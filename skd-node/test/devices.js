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
const fs = require('fs')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_config)
const log = intel.getLogger('TEST.DEVICES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testDevice = {
  uuid: genUuid(),
  controller: config.serial,
  address: '0x21',
  name: 'reader 0x21',
  baudrate: 115200,
  subdevices: [{
    name: 'reader 0x1',
    type: 'reader',
    address: '0x1',
    access_point: '',
    notification: '',
    is_in_use: false,
    control: true
  }]
}

const testDevice2 = {
  uuid: genUuid(),
  controller: '22222222222',
  address: '0x33',
  name: 'reader 0x33',
  baudrate: 115200,
  subdevices: [{
    is_in_use: true,
    name: 'reader 0x1',
    type: 'reader',
    address: '0x1',
    access_point: '',
    notification: genUuid(),
    control: true
  }]
}

const update = {
  uuid: testDevice.uuid,
  controller: config.serial,
  address: '0x21',
  name: 'controller on toilet door',
  baudrate: 115200,
  subdevices: [{
    name: 'my lovely reader 0x1',
    type: 'reader',
    address: '0x1',
    access_point: '',
    notification: '',
    is_in_use: false,
    control: true
  }]
}

const cardReadAction = {
  "binary_data" : "1000000000000001000101000110011001",
  "data" : "141516",
  "device_addr" : "/1/1",
  "subdev_addr" : "/reader/1",
  "subdev_type" : "reader",
  "timestamp" : Date.now(),
  "type" : "CARD READ"
}

const inputAction = {
  "data" : {
      "error" : "",
      "state" : false
  },
  "device_addr" : "/1/1",
  "subdev_addr" : "/input/1",
  "subdev_type" : "input",
  "timestamp" : Date.now(),
  "type" : "DISCRETE INPUT EVENT"
}

const statusAction = {
  "description" : "Output is active",
   "device_addr" : "/1/1",
   "status" : "OK",
   "subdev_addr" : "/output/1",
   "timestamp" : Date.now(),
   "type" : "STATUS"
}

const statusAction1 = {
  "description" : "Output is inactive",
   "device_addr" : "/1/1",
   "status" : "OK",
   "subdev_addr" : "/output/1",
   "timestamp" : Date.now(),
   "type" : "STATUS"
}

const cardReadAction1 = {
  "binary_data" : "1000000000000001000101000110011001",
  "data" : "141516",
  "device_addr" : "/1/1",
  "subdev_addr" : "/reader/1",
  "subdev_type" : "reader",
  "timestamp" : 1669807624196,
  "type" : "CARD READ"
}

function writeDevice(device) {
  return new Promise((resolve, reject) => {
    const script = fs.readFileSync(path.join(__dirname, '../lua/device/create.lua'), 'utf-8')
    db.eval(script, 2, device.uuid, device.controller, JSON.stringify(device), (err, res) => {
      if (err) { reject(new Error(`Error creating device ${device.uuid}: ${err}`)); return }
      if (res) {
        if (device.controller === '22222222222') {
          db.multi()
            .rpush('devices_have_errors', device.uuid)
            .rpush('devices_have_notifications', device.uuid)
            .exec(resolve)
        } else {
          resolve()
        }
      } else {
        reject(new Error(`Device ${device.uuid} already exists`))
      }
    })
  })
}

describe('devices', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing redis before testing: ${err}`)) }
        else { resolve() }
      })
    })

    await writeDevice(testDevice)
    return writeDevice(testDevice2)
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      db.quit()
      done()
    })
  })

  it('should get devices count on /api/v1/devices/count GET', done => {
    chai.request(server).get('/api/v1/devices/count').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(2)
      done()
    })
  })

  it('should get all system devices on /api/v1/devices GET', done => {
    chai.request(server).get('/api/v1/devices').query({ page: 1, page_size: 50 }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(2)
      res.body[0].should.deep.equal(testDevice)
      res.body[1].should.deep.equal(testDevice2)
      done()
    })
  })

  it('should get devices controllers list on /api/v1/devices/controllers_list GET', done => {
    chai.request(server).get('/api/v1/devices/controllers_list').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(2)
      res.body.should.deep.equal([config.serial, '22222222222'])
      done()
    })
  })

  it('should get devices on specified controller on /api/v1/devices/by_controller/<serial> GET', done => {
    chai.request(server).get('/api/v1/devices/by_controller/' + config.serial).end((err, res) => {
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

  it('should get devices with errors on /api/v1/devices/have_errors GET', done => {
    chai.request(server).get('/api/v1/devices/have_errors').query({ page: 1, page_size: 10 }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testDevice2)
      done()
    })
  })

  it('should get devices with errors on /api/v1/devices/have_notifications GET', done => {
    chai.request(server).get('/api/v1/devices/have_notifications').query({ page: 1, page_size: 10 }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testDevice2)
      done()
    })
  })

  it('should find divice by address on controller on /api/v1/devices/find GET', done => {
    chai.request(server).get('/api/v1/devices/find').query({ controller: config.serial, device_address: testDevice.address }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testDevice)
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

  it('should simulate hardware card read event with wrong timestamp', done => {
    chai.request(server).post('/api/v1/devices/action').send(cardReadAction).end((err, res) => {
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

  it('should simulate hardware input event', done => {
    chai.request(server).post('/api/v1/devices/action').send(inputAction).end((err, res) => {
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

  it('should simulate hardware status event', done => {
    chai.request(server).post('/api/v1/devices/action').send(statusAction).end((err, res) => {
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

  it('should simulate hardware status event ', done => {
    chai.request(server).post('/api/v1/devices/action').send(statusAction1).end((err, res) => {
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


  it('should simulate hardware status event with wrong timestamp', done => {
    chai.request(server).post('/api/v1/devices/action').send(cardReadAction1).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(400)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

})
