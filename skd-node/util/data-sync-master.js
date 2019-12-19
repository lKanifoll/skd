const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const DataTypes = require(path.join(__dirname, '../nosql/data-types'))
const replicator = require(path.join(__dirname, './replicator'))
const Notifier = require(path.join(__dirname, './notifier'))

const log = intel.getLogger('REST.DATA_SYNC.MASTER')
const cmdTopic = config.data_sync_cmd
const resTopic = config.data_sync_res
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

const TIMEOUT = 180000
const OBJECTS_IN_ONE_SEND = config.sync_objects_in_one_send || 200
const IMAGES_IN_ONE_SEND =  Math.round(OBJECTS_IN_ONE_SEND/10)

class DataSyncMaster {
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

    this.timer_ = null
    this.handshakeTimer_ = null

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
  }

  get stage() { return this.stage_ }

  get slave_serial() { return this.slaveSerial_ }

  get last_error() { return this.lastError_ }

  get sync_end_ts() { return this.endTs_ }

  get progress() { return Math.floor(this.sentCount_*100/this.objectsCount_) }

  start(serial) {
    if (this.stage_ !== 'STOPPED') {
      log.error(`Can't start syncing ${serial}: Busy with syncing ${this.slaveSerial_}`)
      return
    }

    log.info(`Starting syncing with ${serial}`)
    Notifier.notify(Notifier.INFO, `Начата синхрнизация с контроллера ${config.serial} на ${serial}`, Notifier.SRC_NETWORK, 'Ведущий синхнронзации')

    this.cmdTopic_ = cmdTopic + '/' + serial
    this.stage_ = 'HAND_SHAKE'
    this.slaveSerial_ = serial
    this.lastError_ = ''
    this.sentCount_ = 0
    this.objectsCount_ = 0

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
        this.handshakeTimer_ = setInterval(() => { this.onHandshakeTimer() }, 3000)
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_, master: config.serial, progress: 0 }), { qos: 2 })
      })
      .catch(err => {
        this.lastError_ = err.message
        log.error(err.message)
        this.stop()
      })
  }

  stop() {
    if (this.client_) {
      const client = this.client_
      const message = JSON.stringify({ stage: 'STOPPED', master: config.serial, progress: this.progress })
      this.client_.publish(this.cmdTopic_, message, { qos: 2 }, () => client.end())
      this.client_ = null
    }
    if (this.stage_ !== 'STOPPED' && !this.lastError_) {
      this.lastError_ = 'Синхронизация принудительно остановлена пользователем'
      Notifier.notify(Notifier.ALERT, this.lastError_, Notifier.SRC_NETWORK, 'Ведущий синхрнизации', Notifier.ERR_SYNC_MASTER_STOPPED)
    } else if (this.lastError_) {
      Notifier.notify(Notifier.ALERT, `Ошибка синхрнизации: ${this.lastError_}`, Notifier.SRC_NETWORK, 'Ведущий синхрнизации', Notifier.ERR_SYNC_MASTER)
    }

    clearTimeout(this.timer_)
    this.timer_ = null
    clearInterval(this.handshakeTimer_)
    this.handshakeTimer_ = null
    this.stage_ = 'STOPPED'
    this.endTs_ = Date.now()
    this.progress_ = 0
  }

  onSyncEnd() {
    this.client_.end()
    this.client_ = null
    this.stage_ = 'STOPPED'
    this.endTs_ = Date.now()
    this.progress_ = 100
  }

  calculateSyncObjects() {
    return new Promise((resolve, reject) => {
      const multi = db.multi()
      DataTypes.DATA_MODELS.forEach(Model => {
        if (Model.TYPE === 'devices') {
          multi.select(config.redis_config.db)
          multi.llen(Model.LIST_KEY)
          multi.select(config.redis_main.db)
        } else {
          multi.llen(Model.LIST_KEY)
        }
      })
      multi.select(config.redis_journal.db)
      DataTypes.EVENT_MODEL_KEYS.forEach(type => {
        multi.zcount(type, '-inf', '+inf')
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

  onHandshakeTimer() {
    log.warn(`Retrying handshake with ${this.slaveSerial_}`)
    this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_, master: config.serial, progress: this.progress }), { qos: 2 })
  }

  onResponseTimeout() {
    clearInterval(this.handshakeTimer_)
    this.handshakeTimer_ = null
    this.timer_ = null
    this.lastError_ = `No response from ${this.slaveSerial_} on stage ${this.stage_}`
    log.error(`${this.lastError_}, stopping...`)
    this.stop()
  }

  async startModelSync() {
    if (this.stage_ === 'DATA_SYNC') {
      this.Model_ = DataTypes.DATA_MODEL_MAP[DataTypes.DATA_MODEL_KEYS[this.nextModel_]]
    } else {
      this.Model_ = DataTypes.EVENT_MODEL_MAP[DataTypes.EVENT_MODEL_KEYS[this.nextModel_]]
    }
    this.models_ = await this.Model_.readAllIds()
    log.info(`Starting syncing ${this.models_.length} "${this.Model_.TYPE}" objects`)
    this.nextIdx_ = 0
    this.stage_ === 'DATA_SYNC' ? this.sendNextDataChunk() : this.sendNextEventsChunk()
  }

  sendNextDataChunk() {
    const inc = this.Model_.TYPE === 'images' ? IMAGES_IN_ONE_SEND : OBJECTS_IN_ONE_SEND
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + inc)
    this.Model_.readList(list)
      .then(models => {
        log.debug(`Sending ${list.length} ${this.Model_.TYPE} of ${Math.round(this.models_.length - this.nextIdx_)}`)
        this.nextIdx_ += list.length

        if (!models.length) {
          // Next DATA_SYNC
          this.sentCount_ += inc;
          clearTimeout(this.timer_)
          this.onDataSyncResponse()
          this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
          return
        }

        const revisions = []
        const data = models.map(model => { revisions.push(model.rev_id); return model.json() })
        this.client_.publish(this.cmdTopic_, JSON.stringify({
          stage: this.stage_,
          data_type: this.Model_.TYPE,
          data,
          revisions,
          next_idx: this.nextIdx_,
          master: config.serial,
          progress: this.progress
        }), { qos: 2 })

        this.sentCount_ += inc
        if (this.sentCount_ > this.objectsCount_) { this.sentCount_ = this.objectsCount_ }
      })
      .catch(err => {
        this.lastError_ = `Error reading "${this.Model_.TYPE}" models list: ${err.message}`
        log.error(this.lastError_)
        this.stop()
      })
  }

  onDataSyncResponse() {
    if (this.nextIdx_ < this.models_.length) {
      this.sendNextDataChunk()
    } else {
      if (this.nextModel_ >= DataTypes.DATA_MODEL_KEYS.length - 1) {
        log.info(`All data synced, starting events sync`)
        this.stage_ = 'DATA_SYNC_END'
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_, master: config.serial, progress: this.progress }), { qos: 2 })
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  sendNextEventsChunk() {
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + OBJECTS_IN_ONE_SEND)
    log.debug(`Sending ${list.length} ${this.Model_.TYPE} events of ${Math.round(this.models_.length - this.nextIdx_)}`)
    this.Model_.readList(list)
      .then(models => {
        this.nextIdx_ += list.length
        const data = models.map(model => model.json())
        this.client_.publish(this.cmdTopic_, JSON.stringify({
          stage: this.stage_,
          data_type: this.Model_.TYPE,
          data,
          next_idx: this.nextIdx_,
          master: config.serial,
          progress: this.progress
        }), { qos: 2 })

        this.sentCount_ += 100
        if (this.sentCount_ > this.objectsCount_) { this.sentCount_ = this.objectsCount_ }
      })
      .catch(err => {
        log.error(`Error reading "${this.Model_.TYPE}" events list: ${err.message}`)
      })
  }

  onEventsSyncResponse() {
    if (this.nextIdx_ < this.models_.length) {
      this.sendNextEventsChunk()
    } else {
      if (this.nextModel_ >= DataTypes.EVENT_MODEL_KEYS.length - 1) {
        log.info(`All events synced`)
        this.stage_ = 'SYNC_END'
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_, master: config.serial, progress: this.progress }), { qos: 2 })
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  onResponse(res) {
    log.debug(`Received ${res.stage} stage response`)

    if (this.stage_ === 'STOPPED') { return } // Skip unexpected responses

    if (res.error) {
      this.lastError_ = `Error occured during stage "${res.stage}": ${res.error}`
      log.error(this.lastError_)
      log.error(`Sync failed`)
      this.stop()
      return
    }

    if (res.master !== config.serial) {
      this.lastError_ = `Контроллер уже в процессе синхнронзации с другим контроллером (${res.master})`
      log.error(this.lastError_)
      log.error(`Sync failed`)
      this.stop()
      return
    }

    switch (res.stage) {
      case 'HAND_SHAKE':
        clearInterval(this.handshakeTimer_)
        this.handshakeTimer_ = null
        this.stage_ = 'CLEANUP'
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_, master: config.serial, progress: this.progress }), { qos: 2 })
        break;
      case 'CLEANUP':
        clearTimeout(this.timer_)
        this.stage_ = 'VPN_MEMBERS'
        this.timer_ = setTimeout(() => { this.onResponseTimeout() }, TIMEOUT)
        this.client_.publish(this.cmdTopic_, JSON.stringify({
          stage: 'VPN_MEMBERS',
          vpn_members: replicator.vpn_members,
          master: config.serial,
          progress: this.progress
        }), { qos: 2 })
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
        Notifier.notify(Notifier.INFO, `Контроллер ${this.slaveSerial_} успешно синхронизован с ${config.serial}`, Notifier.SRC_NETWORK, 'Ведущий синхнронзации')
        log.info('Syncing completed')
        this.onSyncEnd()
        break
      case 'STOPPED':
        this.lastError_ = 'Синхронизация принудительно остановлена'
        Notifier.notify(Notifier.ALERT, 'Синхронизация ведомого принудительно остановлена пользователем', Notifier.SRC_NETWORK, 'Ведущий синхрнизации', Notifier.ERR_SYNC_SLAVE_STOPPED)
        log.error(`Sync stopped on slave side`)
        this.stop()
        break
    }
  }
}
const syncer = new DataSyncMaster()

process.on('SkdClose', () => {
  syncer.stop()
  db.quit()
})

module.exports = syncer
