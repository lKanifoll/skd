process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const genUuid = require('uuid/v1')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_config)
const log = intel.getLogger('TEST.DEVICES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testDevice = {
  uuid: genUuid(),
  controller: config.serial,
  address: '0x21',
  name: 'reader 0x21',
  subdevices: [{
    name: 'reader 0x1',
    type: 'reader',
    address: '0x1',
    access_point: ''
  }]
}

const update = {
  uuid: testDevice.uuid,
  controller: config.serial,
  address: '0x21',
  name: 'controller on toilet door',
  subdevices: [{
    name: 'my lovely reader 0x1',
    type: 'reader',
    address: '0x1',
    access_point: genUuid()
  }]
}

function writeDevice(device) {
  const multi = db.multi()
  const subdevices = device.subdevices
  delete device.subdevices

  multi.rpush(`devices_all`, device.uuid, err => {
    if (err) { log.error(`Error adding device ${device.uuid} to devices list: ${err}`) }
  })
  multi.hmset(`device:${device.uuid}`, device, err => {
    if (err) { log.error(`Error setting device:${device.uuid}: ${err}`) }
  })
  multi.set(`device_search:${device.controller}:${device.address}`, device.uuid, err => {
    if (err) { console.error(`Error writing device ${device.name} search key: ${err}`) }
  })
  subdevices.forEach(subdev => {
    multi.rpush(`device_subdevs_all:${device.uuid}`, subdev.address, err => {
      if (err) { log.error(`Error adding ${device.uuid}:${subdev.address} to subdevs list: ${err}`) }
    })
    multi.hmset(`device_subdev:${device.uuid}:${subdev.address}`, subdev, err => {
      if (err) { log.error(`Error writing device ${device.uuid} subdevice data: ${err}`) }
    })
  })

  return new Promise((resolve, reject) => {
    multi.exec((err, results) => {
      device.subdevices = subdevices
      if (err) {
        log.error(`Error writing device ${device.uuid} to db: ${err}`)
        reject()
        return
      }

      for (let res of results) {
        if (res instanceof redis.RedisError) { reject(); return }
      }

      resolve()
    })
  })
}

describe('devices', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      writeDevice(testDevice).then(() => done())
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
