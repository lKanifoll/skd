process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const uuid = require('uuid/v1')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_config)
const log = intel.getLogger('TEST.DEVICES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testDevice = {
  uuid: uuid(),
  controller: config.serial,
  address: '0x998877',
  type: 'reader',
  access_point: ''
}

describe('devices', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      db.hmset(`device:${testDevice.uuid}`, testDevice, err => {
        if (err) { throw new Error(`Error adding test device to redis: ${err}`)}
        done()
      })
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      done()
    })
  })

  it('should get all system devices on /v1/devices GET', done => {
    chai.request(server).get('/v1/devices').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testDevice)
      done()
    })
  })

})
