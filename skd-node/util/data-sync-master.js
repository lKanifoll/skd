const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const EventEmitter = require('events')

const DataTypes = require(path.join(__dirname, '../nosql/data-types'))

const log = intel.getLogger('REST.DATA_SYNC.MASTER')
const cmdTopic = config.data_sync_cmd
const resTopic = config.data_sync_res
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

class DataSyncMaster {
  constructor() {
    this.client_ = null
    this.cmdTopic_ = ''

    this.eventEmitter_ = new EventEmitter()

    this.Model_ = null
    this.models_ = []
    this.nextIdx_ = 0
    this.nextModel_ = 0
  }

  start(serial) {
    log.info(`Starting syncing with ${serial}`)

    this.cmdTopic_ = cmdTopic + '/' + serial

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
    log.info('Syncing completed')
    this.client_.end()
    this.client_ = null
  }

  async startModelSync() {
    this.Model_ = DataTypes.MODEL_MAP[DataTypes.MODEL_KEYS[this.nextModel_]]
    this.models_ = await this.Model_.readModelList()
    this.nextIdx_ = 0
    this.sendNextChunk()
  }

  sendNextChunk() {
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + 5)
    this.nextIdx_ += list.length
    const revisions = []
    const models = this.Model_.readList(list).map(model => { revisions.push[model.data_.rev_id]; return model.json() })
    this.client_.publish(this.cmdTopic_, JSON.stringify({
      stage: 'DATA_SYNC',
      data_type: type,
      data: models,
      revisions,
      next_idx: this.nextIdx_
    }), { qos: 2 })
  }

  onModelSyncResponse() {
    if (this.nextIdx_ < this.models_.length) {
      this.sendNextChunk()
    } else {
      if (this.nextModel_ >= DataTypes.MODEL_KEYS.length - 1) {
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: 'SYNC_END' }), { qos: 2 })
        return
      }
      ++this.nextModel_
      this.startModelSync()
    }
  }

  onResponse(res) {
    log.info(`Received ${res.stage} stage response`)
    switch (res.stage) {
      case 'CLEANUP':
        this.client_.publish(this.cmdTopic_, JSON.stringify({ stage: 'VPN_MEMBERS', vpn_members: [config.serial] }), { qos: 2 })
        break;
      case 'VPN_MEMBERS':
        this.nextModel_ = 0
        this.startModelSync()
        break;
      case 'DATA_SYNC':
        this.onModelSyncResponse()
        break;
      case 'SYNC_END':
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
