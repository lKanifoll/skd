process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const { v1: genUuid } = require('uuid')

chai.use(chaiHttp)

const log = intel.getLogger('TEST.CARDS')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.error(`Redis error: ${err}`))

const testInt = {
  state: 'ACTIVE',
  connections: [{
    controller: config.serial,
    ms1_address: '/1/12',
    ms1_baud_rate: 115200,
    zones: [
      { id: 1, access_points: [genUuid(), genUuid(), genUuid()] },
      { id: 3, access_points: [genUuid()] },
      { id: 4, access_points: [genUuid(), genUuid()] }
    ]
  }]
}

const testConfig = [{
  controller: config.serial,
  configuration: {
    devices: [{
      address: 1,
      deviceType: 1,
      description: 'Test device'
    }, {
      address: 2,
      deviceType: 1
    }],
    sec_zones: [{
      devices: [{
        address: 1,
        zone: 1
      }],
      address: 1,
      description: 'Test zone 1'
    }, {
      devices: [{
        address: 2,
        zone: 2
      }],
      address: 2,
      description: 'Test zone 2'
    }]
  }
}]

describe('r3', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      done()
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      db.quit()
      done()
    })
  })

  it('should set new R3 integration config /api/v1/r3/integration PUT', done => {
    chai.request(server).put('/api/v1/r3/integration').send(testInt).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get current R3 integration config /api/v1/r3/integration GET', done => {
    chai.request(server).get(`/api/v1/r3/integration`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testInt)
      done()
    })
  })

  it('should set new R3 native config /api/v1/r3/config PUT', done => {
    chai.request(server).put('/api/v1/r3/config').send(testConfig).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get current R3 native config /api/v1/r3/config GET', done => {
    chai.request(server).get(`/api/v1/r3/config`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.should.deep.equal(testConfig)
      done()
    })
  })
})
