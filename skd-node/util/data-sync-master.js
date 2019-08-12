const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const DataTypes = require(path.join(__dirname, '../nosql/data-types'))
const replicator = require(path.join(__dirname, './replicator'))

const log = intel.getLogger('REST.DATA_SYNC.MASTER')
const cmdTopic = config.data_sync_cmd
const resTopic = config.data_sync_res
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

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
  }

  get stage() { return this.stage_ }

  get slave_serial() { return this.slaveSerial_ }

  start(serial) {
    if (this.stage_ !== 'STOPPED' && this.stage_ !== 'SYNC_END') {
      log.error(`Can't start syncing ${serial}: Busy with syncing ${this.slaveSerial_}`)
      return
    }

    log.info(`Starting syncing with ${serial}`)

    this.cmdTopic_ = cmdTopic + '/' + serial
    this.stage_ = 'CLEANUP'
    this.slaveSerial_ = serial

    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.debug(`Successfully connected to MQTT server`)
      this.client_.subscribe(resTopic + '/' + serial, err => {
        if (err) { log.error(`Error subscribing to ${resTopic + '/' + serial}: ${err.message}`) }
      })
    })
    this.client_.on('message', (_topic, message) => {
      try {
        this.onResponse(JSON.parse(message))
      } catch (err) {
        log.error(`Error handling sync response: ${err.message}`)
      }
    })

    this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: 'CLEANUP' }), { qos: 2 })
  }

  stop() {
    if (this.client_) {
      this.client_.end()
      this.client_ = null
    }
  }

  onSyncEnd() {
    this.client_.end()
    this.client_ = null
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
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + 5)
    this.Model_.readList(list)
      .then(models => {
        this.nextIdx_ += list.length
        const revisions = []
        const data = models.map(model => { revisions.push(model.data_.rev_id); return model.json() })
        this.client_.publish(this.cmdTopic_, JSON.stringify({
          stage: this.stage_,
          data_type: this.Model_.TYPE,
          data,
          revisions,
          next_idx: this.nextIdx_
        }), { qos: 2 })
      })
      .catch(err => {
        log.error(`Error reading "${this.Model_.TYPE}" models list: ${err.message}`)
      })
  }

  onDataSyncResponse() {
    if (this.nextIdx_ < this.models_.length) {
      this.sendNextDataChunk()
    } else {
      if (this.nextModel_ >= DataTypes.DATA_MODEL_KEYS.length - 1) {
        log.info(`All data synced, starting events sync`)
        this.stage_ = 'DATA_SYNC_END'
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_ }), { qos: 2 })
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  sendNextEventsChunk() {
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + 50)
    this.Model_.readList(list)
      .then(models => {
        this.nextIdx_ += list.length
        const data = models.map(model => model.json())
        this.client_.publish(this.cmdTopic_, JSON.stringify({
          stage: this.stage_,
          data_type: this.Model_.TYPE,
          data,
          next_idx: this.nextIdx_
        }), { qos: 2 })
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
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: this.stage_ }), { qos: 2 })
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  onResponse(res) {
    log.debug(`Received ${res.stage} stage response`)

    if (res.error) {
      log.error(`Error occured during stage "${res.stage}": ${res.error}`)
      log.error(`Sync failed`)
      this.onSyncEnd()
      return
    }

    switch (res.stage) {
      case 'CLEANUP':
        this.stage_ = 'VPN_MEMBERS'
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: 'VPN_MEMBERS', vpn_members: replicator.vpn_members }), { qos: 2 })
        break;
      case 'VPN_MEMBERS':
        this.stage_ = 'DATA_SYNC'
        this.nextModel_ = 0
        this.startModelSync()
        break;
      case 'DATA_SYNC':
        this.onDataSyncResponse()
        break;
      case 'DATA_SYNC_END':
        this.stage_ = 'EVENTS_SYNC'
        this.nextModel_ = 0
        this.startModelSync()
        break;
      case 'EVENTS_SYNC':
        this.onEventsSyncResponse()
       break;
      case 'SYNC_END':
        log.info('Syncing completed')
        this.onSyncEnd()
        break;
    }
  }
}
const syncer = new DataSyncMaster()

process.on('SkdClose', () => {
  syncer.stop()
  db.quit()
})

module.exports = syncer
