const intel = require('intel')
const config = require('config')
const redis = require('redis')

const log = intel.getLogger('REST.MODEL.STAFF-PROPERTIES')
const db = redis.createClient(config.redis_main)
const replica = redis.createClient(config.redis_replica)

db.on('error', err => { log.error(`Redis main db error: ${err}`) })
replica.on('error', err => { log.error(`Redis replica error: ${err}`) })

// Sanely close redis connections
process.on('SkdClose', () => {
  db.quit()
  replica.quit()
})

const defaultProperties = [
  {
    name: 'name',
    type: 'string',
    required: true
  }, {
    name: 'second_name',
    type: 'string',
    required: true
  }, {
    name: 'surname',
    type: 'string',
    required: true
  }
]

class StaffPropertiesModel {
  static get DEFAULT_PROPERTIES() { return defaultProperties.slice(0) }

  static readAll() {
    return Promise.resolve(this.DEFAULT_PROPERTIES.map(prop => new StaffPropertiesModel(prop)))
  }

  constructor(data) {
    this.data_ = data
  }

  json() { return this.data_ }
}

module.exports = StaffPropertiesModel
