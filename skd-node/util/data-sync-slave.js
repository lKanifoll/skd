const mqtt = require('mqtt')
const config = require('config')
const intel = require('intel')
const redis = require('redis')
const path = require('path')
const DataTypes = require(path.join(__dirname, '../nosql/data-types'))
const replicator = require(path.join(__dirname, './replicator'))

const log = intel.getLogger('REST.DATA_SYNC.SLAVE')
const cmdTopic = config.data_sync_cmd + '/' + config.serial
const resTopic = config.data_sync_res + '/' + config.serial
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

class DataSyncSlave {
  constructor() {
    this.client_ = null
  }

  start() {
    log.info(`Starting syncing data`)

    if (this.client_) {
      this.stop()
    }

    replicator.setIgnoreMode()

    // Configure MQTT client
    this.client_ = mqtt.connect(config.mqtt_server)
    this.client_.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server`)
      this.client_.subscribe(cmdTopic, err => {
        if (err) { log.error(`Error subscribing to ${cmdTopic}: ${err.message}`) }
      })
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
    if (this.client_) {
      this.client_.end()
      this.client_ = null
    }
    replicator.unsetIgnoreMode()
  }

  onCleanDb() {
    const multi = db.multi()
    for (let i = 0; i < 6; ++i) {
      multi.select(i)
      multi.flushdb()
    }
    multi.select(config.redis_main)
    multi.exec(err => {
      if (err) {
        const message = `Error cleaning up db: ${err}`
        log.error(message)
        this.onError('CLEANUP', message)
      } else {
        log.info('Successfully deleted all data from database')
        this.client_.publish(resTopic, JSON.stringify({ stage: 'CLEANUP' }), { qos: 2 })
      }
    })
  }

  onSetVpnMembers(members) {
    const multi = db.multi()
    members = members.filter(serial => serial !== config.serial)
    multi.select(config.redis_replica_queue.db)
    multi.del('vpn_members')
    multi.rpush('vpn_members', members)
    multi.select(config.redis_main.db)
    multi.exec(err => {
      if (err) {
        const message = `Error setting vpn members: ${err}`
        log.error(message)
        this.onError('VPN_MEMBERS', message)
      } else {
        replicator.updateVpnMembers()
        this.client_.publish(resTopic, JSON.stringify({ stage: 'VPN_MEMBERS' }), { qos: 2 })
      }
    })
  }

  onDataSync(cmd) {
    const Model = DataTypes.DATA_MODEL_MAP[cmd.data_type]
    log.debug(`Syncing ${cmd.data.length} "${Model.TYPE}" models`)
    const promises = cmd.data.map((params, idx) => {
      const model = new Model(params)
      return model.create(true)
        .then(() => {
          return model.setRevision(cmd.revisions[idx])
        })
        .catch(err => {
          const message = `Error creating instance of "${cmd.data_type}" (${JSON.stringify(params)}): ${err.message}`
          log.error(message)
          return Promise.reject(new Error(message))
        })
    })

    Promise.all(promises)
      .then(() => {
        this.client_.publish(resTopic, JSON.stringify({ stage: 'DATA_SYNC', next_idx: cmd.next_idx, data_type: cmd.data_type }), { qos: 2 })
      })
      .catch(err => {
        log.error(`Error writing sync data to db: ${err.message}`)
        this.onError('DATA_SYNC', err.message)
      })
  }

  onEventsSync(cmd) {
    const Model = DataTypes.EVENT_MODEL_MAP[cmd.data_type]
    log.debug(`Syncing ${cmd.data.length} ${Model.TYPE} events`)
    const promises = cmd.data.map(params => {
      Model.create(params)
        .catch(err => {
          const message = `Error recording ${Model.TYPE} event (${JSON.stringify(params)}): ${err.message}`
          log.error(message)
          return Promise.reject(new Error(message))
        })
    })

    Promise.all(promises)
      .then(() => {
        this.client_.publish(resTopic, JSON.stringify({ stage: 'EVENTS_SYNC', next_idx: cmd.next_idx, data_type: cmd.data_type }), { qos: 2 })
      })
      .catch(err => {
        log.error(`Error writing sync data to db: ${err.message}`)
        this.onError('EVENTS_SYNC', err.message)
      })
  }

  onCommand(cmd) {
    log.info(`Got ${cmd.stage} stage command`)
    switch (cmd.stage) {
      case 'CLEANUP':
        this.onCleanDb()
        break;
      case 'VPN_MEMBERS':
        this.onSetVpnMembers(cmd.vpn_members)
        break;
      case 'DATA_SYNC':
        this.onDataSync(cmd)
        break;
      case 'DATA_SYNC_END':
        this.client_.publish(resTopic, JSON.stringify({ stage: 'DATA_SYNC_END' }), { qos: 2 })
        break;
      case 'EVENTS_SYNC':
        this.onEventsSync(cmd)
        break;
      case 'SYNC_END':
        this.client_.publish(resTopic, JSON.stringify({ stage: 'SYNC_END' }), { qos: 2 }, () => {
          log.info(`Successfully synced data`)
          this.stop()
        })
        break;
      default: log.error(`Unexpected command: ${JSON.stringify(cmd)}`)
    }
  }

  onError(stage, message) {
    this.client_.publish(resTopic, JSON.stringify({ stage, error: message }), { qos: 2 })
    log.error(`Sync failed, stopping`)
    this.stop()
  }
}

const slave = new DataSyncSlave()
process.on('SkdClose', () => {
  slave.stop()
  db.quit()
})

module.exports = slave
