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
  name: 'reader 0x998877',
  access_point: ''
}

const update = {
  uuid: testDevice.uuid,
  controller: config.serial,
  address: '0x998877',
  type: 'reader',
  name: 'reader of toilet door',
  access_point: uuid()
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
      db.quit()
      done()
    })
  })

  it('should get all system devices on /api/v1/devices GET', done => {
    chai.request(server).get('/api/v1/devices').end((err, res) => {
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

  it('should modify device on /api/v1/devices/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/devices/${testDevice.uuid}`).send(update).end((err, res) => {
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

  it('should get device on /api/v1/devices/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/devices/${testDevice.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(update)
      done()
    })
  })

  it('should delete device on /api/v1/devices/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/devices/${testDevice.uuid}`).end((err, res) => {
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

  it('should return 404 error on /api/v1/devices/<UUID> GET for deleted device', done => {
    chai.request(server).get(`/api/v1/devices/${testDevice.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(404)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      res.body.should.have.property('message')
      done()
    })
  })

})
