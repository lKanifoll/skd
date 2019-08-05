const mqtt = require('mqtt')
const intel = require('intel')
const redis = require('redis')
const config = require('config')
const path = require('path')
const EventEmitter = require('events')

// const StaffModel = require(path.join(__dirname, '../nosql/staff'))
const CardModel = require(path.join(__dirname, '../nosql/card'))
const DirectoryModel = require(path.join(__dirname, '../nosql/directory'))

const log = intel.getLogger('REST.SYNCER')
const cmdTopic = config.data_sync_cmd
const resTopic = config.data_sync_res
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

modelKeys = ['cards', 'directories']
const modelsTypes = {
  'cards': CardModel,
  'directories': DirectoryModel
}

class DataSyncMaster {
  constructor() {
    this.client_ = null
    this.stage_ = 'STOPPED'
    this.cmdTopic_ = ''

    this.eventEmitter_ = new EventEmitter()

    this.Model_ = null
    this.models_ = []
    this.nextIdx_ = 0
  }

  start(serial) {
    log.info(`Starting syncing with ${serial}`)

    this.stage_ = 'CLEANUP'
    this.cmdTopic_ = cmdTopic + '/' + serial

    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.debug(`Successfully connected to MQTT server`)
      this.client_.subscribe(resTopic + '/' + serial, err => {
        if (err) { log.error(`Error subscribing to ${resTopic}: ${err.message}`) }
      })
    })
    this.client_.on('message', (_topic, message) => {
      try {
        this.onResponse(JSON.parse(message))
      } catch (err) {
        log.error(`Error handling sync response: ${err.message}`)
      }
    })

    this.client_.publish(cmdTopic, JSON.stringify({ stage: 'CLEANUP' }), { qos: 2 })
  }

  async startModelSync(type) {
    this.Model_ = modelsTypes[type]
    this.models_ = await this.Model_.readModelList()
    this.nextIdx_ = 0
    this.sendNextChunk()
  }

  sendNextChunk() {
    const list = this.models_.slice(this.nextIdx_, this.nextIdx_ + 5)
    this.nextIdx_ += list.length
    const revisions = []
    const models = this.Model_.readList(list).map(model => { revisions.push[model.data_.rev_id]; return model.json() })
    this.client_.publish(cmdTopic, JSON.stringify({
      stage: 'DATA_SYNC',
      data_type: type,
      data: models,
      revisions,
      next_idx = this.nextIdx_
    }), { qos: 2 })
  }

  onModelSyncResponse(res) {
    if (this.nextIdx_ < this.models_.length) {
      this.sendNextChunk()
    } else {
      this.startModelSync()
    }
  }

  onResponse(res) {
    switch (res.stage) {
      case 'CLEANUP':
        this.client_.publish(cmdTopic, JSON.stringify({ stage: 'VPN_MEMBERS', vpn_members: [config.serial] }), { qos: 2 })
        break;
      case 'VPN_MEMBERS':
        this.startModelSync('cards')
        break;
      case 'DATA_SYNC':
        this.onModelSyncResponse(res)
        break;
    }
  }
}

const syncer = new DataSyncMaster()
module.exports = syncer
