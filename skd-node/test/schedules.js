process.env.NODE_ENV = 'test'

const chai = require('chai')
      chaiHttp = require('chai-http')
      path = require('path')
      server = require(path.join(__dirname, '../server'))
      getUuid = require('uuid/v1')
      redis = require('redis')
      config = require('config')
      intel = require('intel')

chai.use(chaiHttp)
const should = chai.should()

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.SCHEDULES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testSchedule = {
  uuid: getUuid(),

}
