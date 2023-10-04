/**
 * Replication mechanism main controller. Singleton
 * @module util/replicator
 * @see Replicator
 */

const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const { v1: genUuid } = require('uuid')
const crypto = require('crypto')
const path = require('path')
const EventEmitter = require('events')
const LuaLoader = require(path.join(__dirname, './lua-loader'))
const pinger = require(path.join(__dirname, './pinger'))
const Notifier = require(path.join(__dirname, './notifier'))
const dbManager = require(path.join(__dirname, './redis-manager'))
const NodeRedFlowManager = require("./node-red-flow-manager");
const UserAccessProfilesManager = require('./user-access-profiles-manager')

const RETRY_TIMEOUT = config.replication_retry_timeout_sec * 1000 || 5000
const MAX_REPLICATION_SENDS = config.max_replications_sends || 300

const log = intel.getLogger('REST.REPLICA')
const db = dbManager.createConnection(config.redis_replica_queue, log)
const cmdTopic = config.replica_cmd
const resTopic = config.replica_res
const myResTopic = config.replica_res + '/' + config.serial
const retryTopic = config.replica_cmd + '/' + config.serial
const vpnMembersTopic = '/' + config.serial + config.vpn_members_update
const apUpdateTopic = '/' + config.serial + config.access_point_state_topic
const SENSOR_STATE_UPDATE_TOPIC = `/${config.serial}${config.sensor_state_update_topic}`
const SENSOR_STATE_UPDATE_REPLICA = `${SENSOR_STATE_UPDATE_TOPIC}/replica`

const vpnMembers = [config.serial]
let vpnMembersHash = ''
let ImageModel = null
let PlanImageModel = null

function createVpnMembersHash() {
  const hash = crypto.createHash('sha256')
  vpnMembers.forEach(serial => hash.update(serial))
  vpnMembersHash = hash.digest('hex')
}

createVpnMembersHash()

/**
 * @class Replicator represents master-master replication mechanism main controller
 * @extends EventEmitter
 * @alias Replicator
 */
class Replicator extends EventEmitter {

  /**
   * Create new instance of replicator
   */
  constructor() {
    super()
    /**
     * MQTT client handler
     * @type {object}
     */
    this.client_ = null
    /**
     * Add to replication queue lua script sha
     * @type {string}
     */
    this.add_ = ''
    /**
     * Remove from replication queue lua script sha
     * @type {string}
     */
    this.remove_ = ''
    /**
     * Add new vpn member lua script sha
     * @type {string}
     */
    this.addMember_ = ''
    /**
     * Remove from vpn member lua script sha
     * @type {string}
     */
    this.removeMember_ = ''
    /**
     * Retry timer handler
     * @type {number}
     */
    this.timer_ = null
    /**
     * Ignore replication commands/events flag
     * @type {boolean}
     */
    this.ignoreMode_ = false
  }

  /**
   * Current vpn members serials
   * @return {string[]} [description]
   */
  get vpn_members() { return vpnMembers }

  /**
   * Initialize replicator instance
   * @param  {ImageModel} imageModel - image model constructor
   * @param  {PlanImageModel} planImageModel - access control plan image model constructor
   */
  init(imageModel, planImageModel) {
    ImageModel = imageModel
    PlanImageModel = planImageModel

    this.add_ = LuaLoader.getScriptSha('replication-queue/add.lua')
    this.remove_ = LuaLoader.getScriptSha('replication-queue/remove.lua')
    this.addMember_ = LuaLoader.getScriptSha('vpn/add.lua')
    this.removeMember_ = LuaLoader.getScriptSha('vpn/remove.lua')

    if (!this.add_ || !this.remove_ || !this.addMember_) { log.error(`Error loading replication scripts!`) }

    // Read vpn members list
    this.updateVpnMembers()

    if (this.client_) { this.client_.end() }
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      this.client_.subscribe(cmdTopic, err => {
        if (err) { log.error(`Error subscribing to replication commands topic: ${err.message}`) }
      })
      this.client_.subscribe(myResTopic, err => {
        if (err) { log.error(`Error subscribing to replication events topic: ${err.message}`) }
      })
      this.client_.subscribe(retryTopic, err => {
        if (err) { log.error(`Error subscribing to replication retry topic: ${err.message}`) }
      })
      this.client_.subscribe(config.licence_replica, err => {
        if (err) { log.error(`Error subscribing to licence replication topic: ${err.message}`) }
      })
    })

    this.client_.on('message', (topic, message) => {
      try {
        const data = JSON.parse(message)
        switch (topic) {
          case cmdTopic:
          case retryTopic: this.onReplica(data); break;
          case myResTopic: this.onResponse(data); break;
          case config.licence_replica: this.onLicenceReplica(data); break;
          default: break;
        }
      } catch (err) {
        log.error(`Error handling message: ${message} from "${topic}": ${err.message}`)
      }
    })

    clearTimeout(this.timer_)
    this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)

    process.on('replicateLicence', licence => this.replicateLicence(licence))
  }

  /**
   * Set ignore mode on
   */
  setIgnoreMode() {
    this.ignoreMode_ = true
  }

  /**
   * Set ignore mode off
   */
  unsetIgnoreMode() {
    this.ignoreMode_ = false
  }

  /**
   * When got devices adding/modification replication
   */
  onDevicesReload() {
    this.emit('devicesListChanged')
  }

  onBiometryUpdate() {
    this.emit('biometryListUpdated')
  }

  /**
   * When devices need update
   */
  onDevicesUpdate() {
    this.emit('devicesListUpdated')
  }

  onRedundancyUpdate() {
    this.emit('devicesRedundancyUpdated')
  }

  /**
   * Send notification about access point creation/updation
   * @param  {string} [uuid]   - access point uuid
   * @param  {string} [source] - update source
   */
  onAccessPointUpdate(uuid, source) {
    // Проверка source !== 'alerts', чтобы не запускать в skd-app-state-listener флоу с type: 'ACCESS POINT STATE CHANGED', который обнуляет состояние точки
    // Событие alerts не меняет ничего в точке, кроме свойства alert_state, которое никак не влияет на логику во флоу (Node Red)
    if (uuid && this.client_ && source !== 'alerts') { this.client_.publish(apUpdateTopic, JSON.stringify({ uuid, source }), { qos: 2 }) }
    this.emit('accessPointsListChanged')
  }

  onR3ConfigUpdate() {
    this.emit('r3ConfigChanged')
  }

  /**
   * Handle vpn members list update
   */
  updateVpnMembers() {
    db.lrange('vpn_members', 0, -1, (err, res) => {
      if (err) { return log.error(`Error getting vpn members list: ${err}`) }
      vpnMembers.length = 0
      Array.prototype.push.apply(vpnMembers, res)
      vpnMembers.push(config.serial)
      vpnMembers.sort()
      createVpnMembersHash()
      this.client_.publish(vpnMembersTopic, JSON.stringify({ update: 'all' }), { qos: 2 })
    })
  }

  /**
   * Handle removement of ourselves from vpn members list
   */
  onRemovedFromVpn() {
    const multi = db.multi()
    multi.del('vpn_members')
    multi.flushdb()
    multi.select(5)
    multi.flushdb()
    multi.select(4)
    multi.exec(err => {
      if (err) { log.error(`Error clearing data on being removed from VPN`) }
    })
    this.emit('removedFromVpn')
  }

  /**
   * Add replication member to vpn members list and replicate it to other members
   * @param  {string}  serial - new controller serial
   * @return {Promise}        empty promise
   */
  async addReplicationMember(serial) {
    await this.replicate('vpn/add.lua', [serial], [])

    await new Promise((resolve, reject) => {
      db.evalsha(this.addMember_, 1, serial, err => {
        if (err) {
          const message = `Error saving new vpn member to db: ${err}`
          log.error(message)
          reject(new Error(message))
        } else {
          vpnMembers.push(serial)
          vpnMembers.sort()
          createVpnMembersHash()
          this.client_.publish(vpnMembersTopic, JSON.stringify({ add: serial }), { qos: 2 })
          resolve()
        }
      })
    })

    Notifier.notify(Notifier.INFO, `Контроллер ${serial} добавлен в кластер`, Notifier.SRC_NETWORK, 'REST API сервис', 0, {
      object_uuid: serial
    })
  }

  /**
   * Remove replication member from vpn members list and replicate it to other members
   * @param  {string}  serial - removed controller serial
   * @return {Promise}        empty promise
   */
  async removeReplicationMember(serial) {
    await this.replicate('vpn/remove.lua', [serial], [])

    await new Promise((resolve, reject) => {
      db.evalsha(this.removeMember_, 1, serial, err => {
        if (err) {
          const message = `Error removing vpn member from db: ${err}`
          log.error(message)
          reject(new Error(message))
        } else {
          const update = vpnMembers.filter(item => item !== serial)
          vpnMembers.length = 0
          Array.prototype.push.apply(vpnMembers, update)
          this.emit('controllerRemovedfromVpn', serial)
          createVpnMembersHash()
          this.client_.publish(vpnMembersTopic, JSON.stringify({ remove: serial }), { qos: 2 })
          resolve()
        } // else
      })
    })

    Notifier.notify(Notifier.WARN, `Контроллер ${serial} удалён из кластера`, Notifier.SRC_NETWORK, 'REST API сервис', 0, {
      object_uuid: serial
    })
  }

  /**
   * Replicate data adding/modification/deletion
   * @param  {string} script       - lua script relative path
   * @param  {string[]} keys       - lua script keys array
   * @param  {string[]} [args=[]]  - lua script arguments
   * @return {Promise}           empty promise on successful setting to replication queue
   */
  replicate(script, keys, args = []) {
    if (this.ignoreMode_) { return Promise.resolve() }

    return new Promise((resolve, reject) => {
      const req_id = genUuid()
      const cmd = {
        req_id,
        controller: config.serial,
        timestamp: Date.now(),
        script,
        keys,
        args,
        vpn_members: vpnMembersHash
      }
      db.evalsha(this.add_, 2, req_id, script, Date.now().toString(), JSON.stringify(keys), JSON.stringify(args), err => {
        if (err) { return reject(new Error(`Error writing to recording queue: ${err}`)) }

        this.client_.publish(cmdTopic, JSON.stringify(cmd), { qos: 2 })
        log.debug(`Sending replication command ${req_id} at ${Date.now()}`)
        resolve()
      })
    })
  }

  /**
   * Handle vpn add replication command
   * @param  {string} serial - new controller serial
   */
  handleVpnAddReplica(serial) {
    if (vpnMembers.find(ctl => ctl === serial) === undefined) {
      vpnMembers.push(serial)
      vpnMembers.sort()
      createVpnMembersHash()
      this.client_.publish(vpnMembersTopic, JSON.stringify({ add: serial }), { qos: 2 })
    }
  }

  // Send update state to sse emitter
  handleSensorStateUpdateReplica(data){
    this.client_.publish(SENSOR_STATE_UPDATE_REPLICA, data, { qos: 2 })
  }

  /**
   * Handle vpn remove replication command
   * @param  {string} serial - controller to remove
   */
  handleVpnRemoveReplica(serial) {
    if (serial === config.serial) {
      // If we were removed from VPN
      log.warn(`We have been removed from VPN!`)
      vpnMembers.length = 0
      vpnMembers.push(config.serial)
      createVpnMembersHash()
      this.onRemovedFromVpn()
    } else {
      const update = vpnMembers.filter(item => item !== serial)
      vpnMembers.length = 0
      Array.prototype.push.apply(vpnMembers, update)
      createVpnMembersHash()
    }
    this.client_.publish(vpnMembersTopic, JSON.stringify({ remove: serial }), { qos: 2 })
  }

   /**
   * Send replication reply
   * @param  {object} cmd - replication command to reply to
   */
   sendReplicaReply(cmd) {
    const reply = {
      req_id: cmd.req_id,
      controller: config.serial,
      destination: cmd.controller,
      timestamp: Date.now()
    }

    this.client_.publish(resTopic + '/' + cmd.controller, JSON.stringify(reply), { qos: 2 })
  }

  /**
   * Handle replication command from other controller
   * @param  {object} cmd - replication command
   */
  onReplica(cmd) {
    if (cmd.controller === config.serial || this.ignoreMode_) { return }

    log.debug(`Got replication command ${cmd.req_id} with script "${cmd.script}" from ${cmd.controller} at ${Date.now()}`)

    // Handle image replication
    let imageReplica = false
    let imageData = ''
    if (cmd.script === 'image/create.lua' || cmd.script === 'image/update.lua') {
      imageReplica = true
      imageData = cmd.args[2]
      cmd.args.length = 2
      // Change image path to satisfy our config
      cmd.args[0] = ImageModel.generateImagePath(cmd.keys[0])
    }

    // Handle access control plan image replication
    let planImageReplica = false
    let planImageData = ''
    if (cmd.script === 'access-control-plan-image/create.lua' || cmd.script === 'access-control-plan-image/update.lua') {
      planImageReplica = true
      planImageData = cmd.args[2]
      cmd.args.length = 2
      // Change image path to satisfy our config
      cmd.args[0] = PlanImageModel.generateImagePath(cmd.keys[0])
    }

    // Handle vpn members replication
    const vpnAdd = cmd.script === 'vpn/add.lua'
    const vpnRemove = cmd.script === 'vpn/remove.lua'
    // Skip adding ourselves
    if (vpnAdd && cmd.keys[0] === config.serial) {
      const reply = {
        req_id: cmd.req_id,
        controller: config.serial,
        timestamp: Date.now()
      }
      this.client_.publish(resTopic + '/' + cmd.controller, JSON.stringify(reply), { qos: 2 })
      return
    }
    // Skip removing non-existing controller
    if (vpnRemove && vpnMembers.find(serial => serial === cmd.keys[0]) === undefined) { return }
    // Check if vpn members lists equal
    if (!vpnAdd && !vpnRemove && cmd.vpn_members !== vpnMembersHash) {
      log.warn(`Got replication command from ${cmd.controller} with VPN members list mismatch:
        our: ${vpnMembersHash} (list: ${JSON.stringify(vpnMembers)}), other: ${cmd.vpn_members}, skipping update`)
      return
    }

    const sha = LuaLoader.getScriptSha(cmd.script)
    if (sha) {
      const args = [sha, cmd.keys.length]
      Array.prototype.push.apply(args, cmd.keys)
      Array.prototype.push.apply(args, cmd.args)
      args.push('r') // replication flag
      args.push(config.serial > cmd.controller) // revision conflict arbitration flag
      db.evalsha(args, (err, res) => {
        console.log('const sha = LuaLoader.getScriptSha(cmd.script)')
        if (err) {
          this.client_.publish(resTopic + '/' + cmd.controller, JSON.stringify({
            req_id: cmd.req_id,
            controller: config.serial,
            timestamp: Date.now()
          }), { qos: 2 })
          log.error(`Error executing replication command: ${JSON.stringify(cmd)}, error: ${err}`)
          return
        }

        if (Array.isArray(res) && res[0] === 'error') {
          return log.error(`Replication script returned error: ${res[1]}, skipping...`)
        }

        if (cmd.script === 'event/delete-alert.lua') {
          this.emit('deleteAlert')
        }

        if (cmd.script === 'device/delete.lua' || cmd.script === 'device_search/save.lua') {
          this.onDevicesReload()
        } else if (cmd.script === 'biometry/create.lua' || cmd.script === 'biometry/update.lua' || cmd.script === 'biometry/delete.lua') {
          this.onBiometryUpdate()
        } else if (cmd.script === 'auth-user/delete.lua') {
          this.emit('authUserDeleted')
        } else if (imageReplica && res !== null) {
          const image = new ImageModel({ uuid: cmd.keys[0], path: cmd.args[0], image_data: imageData })
          image.writeImage().catch(err => log.error(`Error writing image ${cmd.keys[0]} to disk: ${err.message}`))
        } else if (cmd.script === 'image/delete.lua' && res) {
          ImageModel.removeImageFile(res).catch(err => log.error(`Error deleting image ${res} on disk: ${err.message}`))
        } else if (cmd.script === 'staff/delete.lua' || cmd.script === 'visitor/delete.lua') {
          ImageModel.deleteById(cmd.keys[0], true).catch(err => {
            if (err.status !== 404) { log.error(`Error deleting image ${cmd.keys[0]} on disk: ${err.message}`) }
          })
        } else if (planImageReplica && res !== null) {
          const image = new PlanImageModel({ uuid: cmd.keys[0], path: cmd.args[0], image_data: planImageData })
          image.writeImage().catch(err => log.error(`Error writing image ${cmd.keys[0]} to disk: ${err.message}`))
        } else if (cmd.script === 'access-control-plan-image/delete.lua' && res) {
          PlanImageModel.removeImageFile(res).catch(err => log.error(`Error deleting image ${res} on disk: ${err.message}`))
        } else if (cmd.script === 'access-control-plan/delete.lua') {
          PlanImageModel.deleteById(cmd.keys[0], true).catch(err => {
            if (err.status !== 404) { log.error(`Error deleting image ${cmd.keys[0]} on disk: ${err.message}`) }
          })
        } else if (vpnAdd) {
          this.handleVpnAddReplica(cmd.keys[0])
        } else if (vpnRemove) {
          this.handleVpnRemoveReplica(cmd.keys[0])
        } else if (cmd.script.indexOf('access-point/') !== -1 && res !== null) {
          this.onAccessPointUpdate(cmd.keys[0])
        } else if (cmd.script.indexOf('r3/') !== -1) {
          this.emit('r3ConfigChanged')
        } else if (cmd.script.indexOf('staff-properties') !== -1) {
          process.emit('StaffPropsChanged')
        } else if (cmd.script === 'osdp-lines-backup/update.lua') {
          this.onRedundancyUpdate()
        } else if (cmd.script === 'skd_modules/create.lua') {
          NodeRedFlowManager.checkAndUpdateFlows().catch(err => log.error(`Error check node-red flow: ${err.message}`))
        } else if (cmd.script === 'skd_modules/delete.lua') {
          NodeRedFlowManager.deleteFlow(cmd.keys[1]).catch(err => log.error(`Error deleting flow: ${err.message}`))
        } else if (cmd.script === 'device/update.lua') {
          this.onDevicesUpdate()
        } else if (cmd.script === 'staff/update.lua' || cmd.script === 'staff/create.lua'
        || cmd.script === 'visitor/update.lua' || cmd.script === 'visitor/create.lua') {
          UserAccessProfilesManager.updateProfilesExpire(cmd.keys[0])
        } else if (cmd.script === 'monitoring/update-sensor-state.lua') {
          this.handleSensorStateUpdateReplica(cmd.keys[0])
        }

        const reply = {
          req_id: cmd.req_id,
          controller: config.serial,
          destination: cmd.controller,
          timestamp: Date.now()
        }
        this.client_.publish(resTopic + '/' + cmd.controller, JSON.stringify(reply), { qos: 2 })
      })
    } else {
      log.error(`Script ${cmd.script} was not found`)
    }
  }

  /**
   * Handle replication response
   * @param  {object} res - replication response
   */
  onResponse(res) {
    if (res.controller === config.serial || (res.destination && res.destination !== config.serial)) { return }

    log.info(`Controller "${res.controller}" responded for ${res.req_id} at ${Date.now()}`)
    db.evalsha(this.remove_, 2, res.req_id, res.controller, err => {
      if (err) { return log.error(`Error removing replication queue: ${err}`) }
    })
  }

  /**
   * Send replication command retry
   * @param  {object} command     - replication command
   * @param  {string[]} receivers - controllers serials to send to
   */
  async sendRetry(command, receivers) {
    for (const receiver of receivers) {
      log.debug(`Sending replication retry to ${receiver}`)
      await new Promise(resolve => {
        command.retry = true
        this.client_.publish(cmdTopic + '/' + receiver, JSON.stringify(command), { qos: 2 }, resolve)
      })
    }
  }

  /**
   * Replication command retry timer callback
   */
  async onRetryTimer() {
    this.timer_ = null

    if (this.ignoreMode_) {
      this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)
      return
    }

    try {
      const ids = await new Promise((resolve, reject) => {
        db.lrange('commands_queue', 0, -1, (err, res) => {
          if (err) { return reject(new Error(`Error getting retry queue: ${err}`)) }
          resolve(res)
        })
      })

      let sent = 0
      for (const uuid of ids) {
        const multi = db.multi()
        let command = null
        let receivers = []

        multi.hgetall('command:' + uuid, (_err, res) => command = res)
        multi.lrange('command:' + uuid + ':receivers', 0, -1, (_err, res) => receivers = res)

        try {
          await new Promise((resolve, reject) => {
            multi.exec((err, results) => {
              if (err) { return reject(new Error(`Error getting command ${uuid} data: ${err}`)) }

              for (const res of results) {
                if (res instanceof redis.RedisError) {
                  return reject(new Error(`Error getting command ${uuid} data: ${res}`))
                }
              }

              resolve()
            }) // exec
          }) // promise
        } catch (err) {
          log.error(err.message)
          continue
        }

        if (command === null) { continue }

        // Remove queue entries for non members
        for (let i = 0; i < receivers.length; ++i) {
          const receiver = receivers[i]
          if (!vpnMembers.find(member => member === receiver)) {
            log.verbose(`Removing replication queue entry ${uuid} for non member ${receiver}`)
            await new Promise(resolve => {
              db.evalsha(this.remove_, 2, uuid, receiver, err => {
                if (err) { return log.error(`Error removing replication queue entry for non member: ${err}`) }
                resolve()
              })
            })
          }
        }

        if (Date.now() - command.timestamp >= RETRY_TIMEOUT) {
          command.keys = JSON.parse(command.keys)
          command.args = JSON.parse(command.args)
          command.controller = config.serial
          command.vpn_members = vpnMembersHash

          receivers = receivers.filter(rcv => pinger.isAvailable(rcv))

          if (!this.client_) { return }

          if (receivers.length) {
            await this.sendRetry(command, receivers)
            sent += receivers.length
            if (sent > MAX_REPLICATION_SENDS) { break }
          }
        }
      } // for
    } catch (err) {
      log.error(`Error sending replication retries: ${err.message}`)
    }

    if (!this.client_) { return }
    this.timer_ = setTimeout(() => this.onRetryTimer(), RETRY_TIMEOUT)
  }

  replicateLicence(licence) {
    log.info(`Replicating licence to ${vpnMembers.length} members`)
    this.client_.publish(config.licence_replica, JSON.stringify({ controller: config.serial, licence }), { qos: 2 })
  }

  onLicenceReplica(cmd) {
    if (cmd.controller === config.serial) { return }
    log.info(`Got licence upgrade replication from ${cmd.controller}`)
    process.emit('licenceUpgrade', cmd.licence)
  }

  /**
   * Release replicator instance
   */
  cleanup() {
    if (this.client_) { this.client_.end() }
    clearTimeout(this.timer_)
    this.timer_ = null
  }
}

const replicator = new Replicator()

module.exports = replicator
