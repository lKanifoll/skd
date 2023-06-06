/**
 * Data synchronization master module
 * @module util/data-sync-master
 * @see DataSyncMaster
 */

const mqtt = require('mqtt')
const intel = require('intel')
const config = require('config')
const DataTypes = require('../nosql/data-types')
const replicator = require('./replicator')
const Notifier = require('./notifier')
const dbManager = require('./redis-manager')

const log = intel.getLogger('REST.DATA_SYNC.MASTER')
const cmdTopic = config.data_sync_cmd
const resTopic = config.data_sync_res
const db = dbManager.createConnection(config.redis_main, log)

const TIMEOUT = 180000
const OBJECTS_IN_ONE_SEND = config.sync_objects_in_one_send || 200
const IMAGES_IN_ONE_SEND =  Math.round(OBJECTS_IN_ONE_SEND/10)
const PACKET_RESEND_TIMEOUT = 3000

/**
 * @class DataSyncMaster implements controllers data synchronization master
 * @alias DataSyncMaster
 */
class DataSyncMaster {

  /**
   * Create new DataSyncMaster instance
   */
  constructor() {
    this.client_ = null
    this.cmdTopic_ = ''

    this.stage_ = 'STOPPED'
    this.Model_ = null
    this.models_ = []
    this.nextIdx_ = 0
    this.nextModel_ = 0
    this.slaveSerial_ = ''
    this.lastError_ = ''
    this.objectsCount_ = 0
    this.sentCount_ = 0
    this.progress_ = 0
    this.packetIdx_ = 0
    this.currentPacket_ = null

    this.timer_ = null
    this.packetResendTimer_ = null

    this.endTs_ = 0

    replicator.on('controllerRemovedfromVpn', serial => {
      if (this.slaveSerial_ === serial) {
        this.slaveSerial_ = ''
        this.lastError_ = ''
        this.endTs_ = 0
      }
    })

    replicator.on('removedFromVpn', () => {
      this.slaveSerial_ = ''
      this.lastError_ = ''
      this.endTs_ = 0
    })

    this.syncQueue_ = []
  }

  /** @type {string} */
  get stage() { return this.stage_ }
  /** @type {object[]} */
  get sync_queue() { return this.syncQueue_ }
  /** @type {string} */
  get slave_serial() { return this.slaveSerial_ }
  /** @type {string} */
  get last_error() { return this.lastError_ }
  /** @type {number} */
  get sync_end_ts() { return this.endTs_ }
  /** @type {number} */
  get progress() { return Math.floor(this.sentCount_*100/this.objectsCount_) }

  /**
   * Queue controller for synchronization
   * @param  {string} serial - controller serial
   */
  queueControllerSync(serial) {
    if (this.syncQueue_.find(entry => entry.serial === serial)) { return }

    this.syncQueue_.push({ serial, last_error: '', retries: 0 })
    if (this.syncQueue_.length === 1) {
      this.start(serial)
    }
  }

  /**
   * Dequeue controller from synchronization or stop sync that in progress
   * @param  {string} serial - controller serial
   */
  dequeueControllerSync(serial) {
    if (!this.syncQueue_.length) { return }

    if (this.slave_serial === serial) {
      this.stop()
    } else {
      this.syncQueue_ = this.syncQueue_.filter(item => item.serial !== serial)
    }
  }

  /**
   * Start synchronization with controller
   * @param  {string} serial - controller to sync with
   */
  start(serial) {
    if (this.stage_ !== 'STOPPED') {
      log.error(`Can't start syncing ${serial}: Busy with syncing ${this.slaveSerial_}`)
      return
    }

    log.info(`Starting syncing with ${serial}`)
    Notifier.notify(Notifier.INFO, `Начата синхронизация с контроллера ${config.serial} на ${serial}`, Notifier.SRC_NETWORK, 'Ведущий синхронизации')

    this.cmdTopic_ = cmdTopic + '/' + serial
    this.stage_ = 'HAND_SHAKE'
    this.slaveSerial_ = serial
    this.lastError_ = ''
    this.sentCount_ = 0
    this.objectsCount_ = 0
    this.packetIdx_ = 0
    this.progress_ = 0

    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.debug(`Successfully connected to MQTT server`)
      if (!this.client_) { return }
      this.client_.subscribe(resTopic + '/' + serial + '/' + config.serial, err => {
        if (err) { log.error(`Error subscribing to ${resTopic + '/' + serial}: ${err.message}`) }
      }, { qos: 2 })
    })
    this.client_.on('message', (_topic, message) => {
      try {
        this.onResponse(JSON.parse(message))
      } catch (err) {
        log.error(`Error handling sync response: ${err.message}`)
      }
    })

    this.calculateSyncObjects()
      .then(count => {
        log.info(`Starting syncing ${count} objects`)
        this.objectsCount_ = count
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
        this.sendSyncPacket()
      })
      .catch(err => {
        this.lastError_ = err.message
        log.error(err.message)
        this.stop()
      })
  }

  /**
   * Stop current synchronization
   */
  stop() {
    clearTimeout(this.packetResendTimer_)
    this.packetResendTimer_ = null

    if (this.client_) {
      const client = this.client_
      ++this.packetIdx_
      const message = JSON.stringify({ index: this.packetIdx_, stage: 'STOPPED', master: config.serial, progress: this.progress_ })
      this.client_.publish(this.cmdTopic_, message, { qos: 2 }, () => client.end())
      this.client_ = null
    }
    if (this.stage_ !== 'STOPPED' && !this.lastError_) {
      this.lastError_ = 'Синхронизация принудительно остановлена пользователем'
      Notifier.notify(Notifier.ALERT, this.lastError_, Notifier.SRC_NETWORK, 'Ведущий синхронизации', Notifier.ERR_SYNC_MASTER_STOPPED)
      this.syncQueue_ = []
    } else if (this.lastError_) {
      if (this.syncQueue_.length) { this.syncQueue_[0].last_error = this.lastError_ }
      Notifier.notify(Notifier.ALERT, `Ошибка синхронизации: ${this.lastError_}`, Notifier.SRC_NETWORK, 'Ведущий синхронизации', Notifier.ERR_SYNC_MASTER)
    }

    clearTimeout(this.timer_)
    this.timer_ = null
    this.stage_ = 'STOPPED'
    this.endTs_ = Date.now()
    this.progress_ = 0

    if (this.lastError_ && this.syncQueue_.length > 0) {
      const entry = this.syncQueue_.shift()
      if (++entry.retries < 5) {
        this.syncQueue_.push(entry)
      } else {
        if (!this.syncQueue_.length) { return }
      }
      this.start(this.syncQueue_[0].serial)
    }
  }

  /**
   * Handle synchronization end
   */
  onSyncEnd() {
    clearTimeout(this.packetResendTimer_)
    this.packetResendTimer_ = null

    this.client_.end()
    this.client_ = null

    this.stage_ = 'STOPPED'
    this.endTs_ = Date.now()
    this.progress_ = 100

    if (this.syncQueue_.length > 1) {
      this.syncQueue_.shift()
      this.start(this.syncQueue_[0].serial)
    } else {
      this.syncQueue_ = []
    }
  }

  /**
   * Resend packet to slave
   * @param  {object} packet - packet to resend
   */
  onPacketResend(packet) {
    if (!this.client_) { return }

    log.warn(`Resending sync packet ${packet.index}`)
    this.client_.publish(this.cmdTopic_, JSON.stringify(packet), { qos: 2 })
    if (this.packetResendTimer_) { clearTimeout(this.packetResendTimer_) }
    this.packetResendTimer_ = setTimeout(this.onPacketResend.bind(this, packet), PACKET_RESEND_TIMEOUT)
  }

  /**
   * Send sync packet to slave
   * @param  {object} [packet={}] extra data to send
   */
  sendSyncPacket(packet = {}, skipPacketInc = false) {
    if (!skipPacketInc) { ++this.packetIdx_ }

    this.progress_ = Math.round(this.sentCount_*100/this.objectsCount_)
    if (this.progress_ > 100) { this.progress_ = 100 }

    packet.stage = this.stage_
    packet.index = this.packetIdx_
    packet.master = config.serial
    packet.progress = this.progress_

    this.client_.publish(this.cmdTopic_, JSON.stringify(packet), { qos: 2 })
    if (this.packetResendTimer_) { clearTimeout(this.packetResendTimer_) }
    this.packetResendTimer_ = setTimeout(this.onPacketResend.bind(this, packet), PACKET_RESEND_TIMEOUT)
  }

  /**
   * Calculate object to be synced
   * @return {Promise<number>} promise with objects count
   */
  calculateSyncObjects() {
    return new Promise((resolve, reject) => {
      const multi = db.multi()
      DataTypes.DATA_MODELS.forEach(Model => {
        if (Model.TYPE === 'devices') {
          multi.select(config.redis_config.db)
          multi.llen(Model.LIST_KEY)
          multi.select(config.redis_main.db)
        } else if (Model.TYPE === 'r3') {
          multi.eval('return 2', 0)
        } else {
          multi.llen(Model.LIST_KEY)
        }
      })
      DataTypes.events.forEach(model => {
        if (model.TYPE === 'alerts') {
          multi.select(config.redis_main.db)
          multi.llen(model.LIST_KEY)
        } else {
          multi.select(config.redis_journal.db)
          multi.zcount(model.TYPE, '-inf', '+inf')
        }
      })
      multi.select(config.redis_main.db)
      multi.exec((err, res) => {
        log.debug(`${JSON.stringify(res)}`)
        if (err) { return reject(new Error(`Error calculating sync objects count: ${err}`)) }
        resolve(res.reduce((acc, value) => {
          return typeof value === 'number' ? acc + value : acc
        }))
      })
    })
  }

  /**
   * Slave response timeout handler
   */
  onResponseTimeout() {
    this.timer_ = null
    this.lastError_ = `No response from ${this.slaveSerial_} on stage ${this.stage_}`
    log.error(`${this.lastError_}, stopping...`)
    this.stop()
  }

  /**
   * Start models synchronization
   * @return {Promise} empty promise
   */
  async startModelSync() {
    if (this.stage_ === 'DATA_SYNC') {
      this.Model_ = DataTypes.DATA_MODELS[this.nextModel_]
    } else {
      this.Model_ = DataTypes.events[this.nextModel_]
    }

    ++this.packetIdx_

    this.models_ = await this.Model_.readAllIds()
    log.info(`Starting syncing ${this.models_.length} "${this.Model_.TYPE}" objects`)
    this.nextIdx_ = 0
    this.stage_ === 'DATA_SYNC' ? this.sendNextDataChunk() : this.sendNextEventsChunk()
  }

  /**
   * Send next data objects portion to slave
   */
  sendNextDataChunk() {
    const inc = this.Model_.TYPE === 'images' ? IMAGES_IN_ONE_SEND : OBJECTS_IN_ONE_SEND
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + inc)
    this.Model_.readList(list)
      .then(models => {
        log.debug(`Sending ${list.length} ${this.Model_.TYPE} of ${Math.round(this.models_.length - this.nextIdx_)}`)
        this.nextIdx_ += list.length

        if (!models.length) {
          // Next DATA_SYNC
          --this.packetIdx_
          this.sentCount_ += inc
          clearTimeout(this.timer_)
          this.onDataSyncResponse()
          this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
          return
        }

        const revisions = []
        const data = models.map(model => { revisions.push(model.rev_id); return model.json() })
        this.sendSyncPacket({
          data_type: this.Model_.TYPE,
          data,
          revisions
        }, true)

        this.sentCount_ += inc
        if (this.sentCount_ > this.objectsCount_) { this.sentCount_ = this.objectsCount_ }
      })
      .catch(err => {
        --this.packetIdx_
        this.lastError_ = `Error reading "${this.Model_.TYPE}" models list: ${err.message}`
        log.error(this.lastError_)
        this.stop()
      })
  }

  /**
   * Handle data sync packet response
   */
  onDataSyncResponse() {
    if (this.nextIdx_ < this.models_.length) {
      ++this.packetIdx_
      this.sendNextDataChunk()
    } else {
      if (this.nextModel_ >= DataTypes.DATA_MODELS.length - 1) {
        log.info(`All data synced, starting events sync`)
        this.stage_ = 'DATA_SYNC_END'
        this.sendSyncPacket()
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  /**
   * Send next events portion
   */
  sendNextEventsChunk() {
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + OBJECTS_IN_ONE_SEND)
    log.debug(`Sending ${list.length} ${this.Model_.TYPE} events of ${Math.round(this.models_.length - this.nextIdx_)} in packet ${this.packetIdx_}`)
    this.Model_.readList(list)
      .then(models => {
        this.nextIdx_ += list.length
        const data = models.map(model => model.json())
        this.sendSyncPacket({ data_type: this.Model_.TYPE, data }, true)

        this.sentCount_ += models.length
        if (this.sentCount_ > this.objectsCount_) { this.sentCount_ = this.objectsCount_ }
      })
      .catch(err => {
        log.error(`Error reading "${this.Model_.TYPE}" events list: ${err.message}`)
      })
  }

  /**
   * Handle events packet response
   */
  onEventsSyncResponse() {
    if (this.nextIdx_ < this.models_.length) {
      ++this.packetIdx_
      this.sendNextEventsChunk()
    } else {
      if (this.nextModel_ >= DataTypes.events.length - 1) {
        log.info(`All events synced`)
        this.stage_ = 'SYNC_END'
        this.sendSyncPacket()
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  /**
   * Handle slave response
   * @param  {object} res - data sync slave response
   */
  onResponse(res) {
    log.debug(`Received ${res.stage} stage response with index ${res.index}`)

    if (this.stage_ === 'STOPPED' || !res.index || res.index < this.packetIdx_ ) { return } // Skip unexpected or late responses

    if (res.error) {
      this.lastError_ = `Error occured during stage "${res.stage}": ${res.error}`
      log.error(this.lastError_)
      log.error(`Sync failed`)
      this.stop()
      return
    }

    if (res.master !== config.serial) {
      this.lastError_ = `Контроллер уже в процессе синхронизации с другим контроллером (${res.master})`
      log.error(this.lastError_)
      log.error(`Sync failed`)
      this.stop()
      return
    }

    clearTimeout(this.packetResendTimer_)
    this.packetResendTimer_ = null

    switch (res.stage) {
      case 'HAND_SHAKE':
        this.stage_ = 'CLEANUP'
        this.sendSyncPacket()
        break;
      case 'CLEANUP':
        clearTimeout(this.timer_)
        this.stage_ = 'VPN_MEMBERS'
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
        this.sendSyncPacket({ vpn_members: replicator.vpn_members })
        break;
      case 'VPN_MEMBERS':
        clearTimeout(this.timer_)
        this.stage_ = 'DATA_SYNC'
        this.nextModel_ = 0
        this.startModelSync()
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
        break
      case 'DATA_SYNC':
        clearTimeout(this.timer_)
        this.onDataSyncResponse()
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
        break
      case 'DATA_SYNC_END':
        clearTimeout(this.timer_)
        this.stage_ = 'EVENTS_SYNC'
        this.nextModel_ = 0
        this.startModelSync()
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
        break
      case 'EVENTS_SYNC':
        clearTimeout(this.timer_)
        this.onEventsSyncResponse()
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
       break
      case 'SYNC_END':
        clearTimeout(this.timer_)
        this.timer_ = null
        Notifier.notify(Notifier.INFO, `Контроллер ${this.slaveSerial_} успешно синхронизирован с ${config.serial}`, Notifier.SRC_NETWORK, 'Ведущий синхронизации')
        log.info('Syncing completed')
        this.onSyncEnd()
        break
      case 'STOPPED':
        this.lastError_ = 'Синхронизация принудительно остановлена'
        Notifier.notify(Notifier.ALERT, 'Синхронизация ведомого принудительно остановлена пользователем', Notifier.SRC_NETWORK, 'Ведущий синхронизации', Notifier.ERR_SYNC_SLAVE_STOPPED)
        log.error(`Sync stopped on slave side`)
        this.stop()
        break
    }
  }
}

// Singleton
const syncer = new DataSyncMaster()

process.on('SkdClose', () => {
  syncer.stop()
})

module.exports = syncer
