const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const path = require('path')
const fs = require('fs')
const DataTypes = require('../nosql/data-types')
const replicator = require('./replicator')
const ImageModel = require('../nosql/image')
const Notifier = require('./notifier')
const dbManager = require('./redis-manager')

const log = intel.getLogger('REST.DATA_SYNC.SLAVE')
const cmdTopic = config.data_sync_cmd + '/' + config.serial
const resTopic = config.data_sync_res + '/' + config.serial
const db = dbManager.createConnection(config.redis_main, log)

const TIMEOUT = 180000

class DataSyncSlave {
  constructor() {
    this.client_ = null
    this.stage_ = 'STOPPED'
    this.masterSerial_ = ''
    this.timer_ = null
    this.lastError_ = ''
    this.endTs_ = 0
    this.lastMaster_ = ''
    this.progress_ = 0
    this.packetIdx_ = 0

    replicator.on('controllerRemovedfromVpn', serial => {
      if (this.masterSerial_ === serial) {
        this.masterSerial_ = ''
        this.lastError_ = ''
        this.endTs_ = 0
        this.lastMaster_ = ''
      }
    })

    this.init()
  }

  get stage() { return this.stage_ }

  get master_serial() { return this.masterSerial_ || this.lastMaster_ }

  get last_error() { return this.lastError_ }

  get sync_end_ts() { return this.endTs_ }

  get progress() { return this.progress_ }

  init() {
    log.info(`Initializing data sync slave`)

    this.stage_ = 'STOPPED'
    this.masterSerial_ = ''

    // Configure MQTT client
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server`)
      this.client_.subscribe(cmdTopic, err => {
        if (err) { log.error(`Error subscribing to ${cmdTopic}: ${err.message}`) }
      }, { qos: 2 })
    })
    this.client_.on('message', (_topic, message) => {
      try {
        this.onCommand(JSON.parse(message))
      } catch (err) {
        log.error(`Error handling sync command "${message}": ${err.message}`)
      }
    })
  }

  stop() {
    clearTimeout(this.timer_)
    this.timer_ = null

    if (this.stage_ !== 'SYNC_END' && !this.lastError_) {
      this.lastError_ = 'Синхронизация принудительно остановлена пользователем'
      Notifier.notify(Notifier.ALERT, this.lastError_, Notifier.SRC_NETWORK, 'Ведомый синхронизации', Notifier.ERR_SYNC_SLAVE_STOPPED)
    }
    this.stage_ = 'STOPPED'
    this.endTs_ = Date.now()

    replicator.unsetIgnoreMode()
    this.masterSerial_ = ''
    this.progress_ = 0
    this.packetIdx_ = 0

    process.emit('StaffPropsChanged')
  }

  sendSyncPacketResponse(response = {}) {
    response.stage = response.stage || this.stage_
    response.master = this.masterSerial_
    response.index = this.packetIdx_

    this.client_.publish(resTopic + '/' + this.masterSerial_, JSON.stringify(response), { qos: 2 })
  }

  onCmdTimeout() {
    this.timer_ = null
    if (this.stage_ === 'STOPPED') { return }
    this.lastError_ = 'Истекло время ожидания мастера'
    this.stop()
  }

  async removeImages() {
    const exists = await new Promise(resolve => {
      fs.access(ImageModel.IMAGES_FILES_DIR, fs.constants.F_OK, err => {
        resolve(!err)
      })
    })

    if (!exists) { return }

    const images = await new Promise((resolve, reject) => {
      fs.readdir(ImageModel.IMAGES_FILES_DIR, (err, files) => {
        if (err) { return reject(new Error(`Error reading images directory: ${err.message}`)) }
        resolve(files.map(file => path.join(ImageModel.IMAGES_FILES_DIR, `./${file}`)))
      })
    })

    log.debug(`Removing ${images.length} images files`)

    return Promise.all(images.map(image => {
      return new Promise(resolve => {
        fs.unlink(image, err => {
          if (err) { log.error(`Error deleting image file: "${image}"`) }
          resolve()
        })
      })
    }))
  }

  onCleanDb() {
    const multi = db.multi()
    for (let i = 0; i < 6; ++i) {
      multi.select(i)
      multi.flushdb()
    }
    multi.select(config.redis_main.db)
    multi.exec(err => {
      if (err) {
        const message = `Error cleaning up db: ${err}`
        log.error(message)
        this.onError('CLEANUP', message)
      } else {
        this.removeImages()
          .then(() => {
            log.info('Successfully deleted all data from database')
            this.sendSyncPacketResponse()
          })
          .catch(err => {
            log.error(`Error cleaning images directory: ${err.message}`)
            this.sendSyncPacketResponse()
          })
      }
    })
  }

  onSetVpnMembers(members) {
    const multi = db.multi()
    const newMembers = members.filter(serial => serial !== config.serial)
    multi.select(config.redis_replica_queue.db)
    multi.del('vpn_members')
    multi.rpush('vpn_members', newMembers, err => {
      if (err) { log.error(`Error setting vpn members (${JSON.stringify(newMembers)}): ${err}`) }
    })
    multi.select(config.redis_main.db)
    multi.exec(err => {
      if (err) {
        const message = `Error setting vpn members: ${err}`
        log.error(message)
        this.onError('VPN_MEMBERS', message)
      } else {
        replicator.updateVpnMembers()
        this.sendSyncPacketResponse()
      }
    })
  }

  onDataSync(cmd) {
    const Model = DataTypes.CLASSES_MAP[cmd.data_type]
    if (!Model) { return this.onError('DATA_SYNC', 'Unsupported data type ' + cmd.data_type) }
    log.debug(`Syncing ${cmd.data.length} "${Model.TYPE}" models`)
    const promises = cmd.data.map((params, idx) => {
      const model = new Model(params)
      return model.create(true) // true to skip creating password hash in auth users on sync
        .then(() => {
          if(model.createDefault){ model.createDefault() }
          return model.setRevision(cmd.revisions[idx])
        })
        .catch(err => {
          const message = `Error creating instance of "${cmd.data_type}" (${JSON.stringify(params)}): ${err.message}`
          if (err.status === 409) { return }
          log.error(message)
          throw new Error(message)
        })
    })

    Promise.all(promises)
      .then(() => {
        this.sendSyncPacketResponse({ data_type: cmd.data_type })
      })
      .catch(err => {
        log.error(`Error writing sync data to db: ${err.message}`)
        this.onError('DATA_SYNC', err.message)
      })
  }

  onEventsSync(cmd) {
    const Model = DataTypes.CLASSES_MAP[cmd.data_type]
    if (!Model) { return this.onError('EVENTS_SYNC', 'Unsupported events type ' + cmd.data_type) }
    log.debug(`Syncing ${cmd.data.length} ${Model.TYPE} events`)
    const promises = cmd.data.map(params => {
      return Model.create(params)
        .catch(err => {
          const message = `Error recording ${Model.TYPE} event (${JSON.stringify(params)}): ${err.message}`
          if (err.status === 409) {
            log.warn(message)
            return
          }

          log.error(message)
          throw new Error(message)
        })
    })

    Promise.all(promises)
      .then(() => {
        this.sendSyncPacketResponse({ data_type: cmd.data_type })
      })
      .catch(err => {
        log.error(`Error writing sync data to db: ${err.message}`)
        this.onError('EVENTS_SYNC', err.message)
      })
  }

  onCommand(cmd) {
    log.info(`Got ${cmd.stage} stage command with progress ${cmd.progress} from ${cmd.master}`)

    // Sync stopped by user
    if (!this.masterSerial_ && cmd.stage !== 'HAND_SHAKE') {
      this.client_.publish(resTopic + '/' + cmd.master, JSON.stringify({ stage: 'STOPPED', master: cmd.master }, { qos: 2 }))
      return
    }

    // Check master is our master
    if (this.masterSerial_ && this.masterSerial_ !== cmd.master) {
      log.warn(`While syncing with master ${this.masterSerial_}, got command from another master: ${cmd.master}, ignoring...`)
      return
    }

    // Resend response
    if (cmd.index === this.packetIdx_) {
      this.sendSyncPacketResponse()
      return
    }

    // Check received packet is next
    if (cmd.index != this.packetIdx_ + 1) {
      log.warn(`Received packet out of order (our: ${this.packetIdx_}, got: ${cmd.index}), ignoring...`)
      return
    }

    this.packetIdx_ = cmd.index

    clearTimeout(this.timer_)
    this.timer_ = setTimeout(this.onCmdTimeout.bind(this), TIMEOUT)
    this.progress_ = cmd.progress

    switch (cmd.stage) {
      case 'HAND_SHAKE':
        if (this.stage_ === 'STOPPED') {
          this.stage_ = 'HAND_SHAKE'
          if (cmd.master === config.serial) {
            this.onError(this.stage_, `Trying to sync with myself! Aborting...`)
          } else {
            replicator.setIgnoreMode()
            this.lastError_ = ''
            this.masterSerial_ = cmd.master
            this.lastMaster_ = cmd.master
            this.packetIdx_ = cmd.index
            this.sendSyncPacketResponse()
            Notifier.notify(Notifier.INFO, `Начата синхронизация с контроллера ${cmd.master} на ${config.serial}`, Notifier.SRC_NETWORK, 'Ведомый синхронизации')
          }
        } else if (this.stage_ !== 'HAND_SHAKE' || cmd.master !== this.masterSerial_) {
          log.warn(`Got HAND_SHAKE during ${this.stage_} from ${cmd.master}, ignoring...`)
        }
        break
      case 'CLEANUP':
        this.stage_ = 'CLEANUP'
        this.masterSerial_ = cmd.master
        this.onCleanDb()
        break
      case 'VPN_MEMBERS':
        this.stage_ = 'VPN_MEMBERS'
        this.onSetVpnMembers(cmd.vpn_members)
        break
      case 'DATA_SYNC':
        this.stage_ = 'DATA_SYNC'
        this.onDataSync(cmd)
        break
      case 'DATA_SYNC_END':
        this.stage_ = 'DATA_SYNC_END'
        this.sendSyncPacketResponse()
        replicator.onDevicesReload()
        replicator.onAccessPointUpdate()
        replicator.onR3ConfigUpdate()
        this.requestDevicesStatus()
        break
      case 'EVENTS_SYNC':
        this.stage_ = 'EVENTS_SYNC'
        this.onEventsSync(cmd)
        break
      case 'SYNC_END':
        this.stage_ = 'SYNC_END'
        this.client_.publish(resTopic + '/' + this.masterSerial_, JSON.stringify({ stage: 'SYNC_END', master: this.masterSerial_, index: this.packetIdx_ }), { qos: 2 }, () => {
          Notifier.notify(Notifier.INFO, `Контроллер ${config.serial} успешно синхронизирован с ${this.masterSerial_}`, Notifier.SRC_NETWORK, 'Ведомый синхронизации')
          log.info(`Successfully synced data`)
          // Boot preconfig
          log.info(`Check boot preconfig ${process.cwd()}/config/preconfig/current.json...`)
          if (fs.existsSync(`${process.cwd()}/config/preconfig/current.json`)) {
            replicator.unsetIgnoreMode()
            log.info(`Preconfig boot exists! Loading...`)
            let manifest = {}
            try {
              manifest = JSON.parse(fs.readFileSync(`${process.cwd()}/config/preconfig/current.json`).toString("utf8"))
            } catch (err) {
              log.error(`Preconfig manifest read error: ${err.message}`)
            }
            if (manifest.loader) {
              let loader
              try {
                loader = new (require(`${process.cwd()}/config/preconfig/${manifest.name}/${manifest.loader}`))()
                log.debug(`${process.cwd()}/config/preconfig/${manifest.name}/${manifest.loader} ${loader}`)
              } catch (err) {
                log.error(`Preconfig loader read error: ${err.message}`)
              }
              loader.main(manifest.preconfig).finally(() => { replicator.setIgnoreMode() }).catch(err => {
                log.error(`Preconfig main execution error: ${err.message}`)
              })
            }
          }
          this.stop()
        })
        break
      case 'STOPPED':
        log.warn(`Got stop command from master ${cmd.master} before sync end! Stopping on stage ${this.stage_} - ${cmd.process}% sync`)
        this.stop()
        break
      default: log.error(`Unexpected command: ${JSON.stringify(cmd)}`)
    }
  }

  onError(stage, message) {
    this.lastError_ = message
    this.sendSyncPacketResponse({ error: message, stage })
    Notifier.notify(Notifier.ALERT, `Ошибка синхронизации: ${message}`, Notifier.SRC_NETWORK, 'Ведомый синхронизации', Notifier.ERR_SYNC_SLAVE)
    log.error(`Sync failed, stopping`)
    this.stop()
  }

  requestDevicesStatus() {
    this.client_.publish('/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'STATUS' }), { qos: 2 })
  }
}

const slave = new DataSyncSlave()
process.on('SkdClose', () => {
  slave.stop()
})

module.exports = slave
