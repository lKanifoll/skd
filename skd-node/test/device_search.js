process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const redis = require('redis')
const { v1: genUuid } = require('uuid')

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.DEVICE_SEARCH')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events
const db = redis.createClient(config.redis_search)
db.on('error', err => { log.error(`Redis error: ${err}`) })

let client
let searchStatus = 'STOPPED'
const testDevice = {
  address: 'test0x1',
  vendor: 'Test vendor',
  baudrate: 115200,
  subdevices: [{ address: '1', type: 'reader' }, { address: '2', type: 'lock' }]
}

const testDevice2 = {
  address: 'test0x2',
  vendor: 'Test vendor',
  baudrate: 115200,
  subdevices: [{ address: '1', type: 'reader' }, { address: '2', type: 'lock' }]
}

const savedDevice = {
  uuid: genUuid(),
  name: 'test device',
  address: 'test0x1',
  vendor: 'Test vendor',
  controller: config.serial,
  baudrate: 115200,
  subdevices: [{
    address: '1',
    type: 'reader',
    name: 'dev1',
    access_point: '',
    is_in_use: false,
    control: false
  }, {
    address: '2',
    type: 'lock',
    name: 'lock 2',
    access_point: '',
    is_in_use: false,
    control: false
  }]
}

const if1 = {
  start_addr: 1,
  stop_addr: 126
}

describe('device_search', () => {
  before(done => {
    client = mqtt.connect(config.mqtt_server)
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      client.subscribe(cmdTopic, err => {
        if (err) {
          log.error(`Error subscribing on "${cmdTopic}": ${err}`)
        }

        db.flushdb(() => { done() })
      })
    })

    client.on('message', (_topic, message) => {
      const command = JSON.parse(message)
      switch(command.type) {
        case 'START':
          searchStatus = 'STARTED'
          client.publish(eventsTopic, JSON.stringify({ type: 'STATUS', status: searchStatus, if1: if1 }))
          break
        case 'STOP':
          // Imitate found devices
          client.publish(eventsTopic, JSON.stringify({
            type: 'FOUND',
            timestamp: new Date().getTime(),
            device: testDevice
          }))
          client.publish(eventsTopic, JSON.stringify({
            type: 'FOUND',
            timestamp: new Date().getTime() + 1,
            device: testDevice2
          }))
          setTimeout(() => {
            searchStatus = 'STOPPED'
            client.publish(eventsTopic, JSON.stringify({ type: 'STATUS', status: searchStatus }))
            process.emit('DeviceSearchStopped')
          }, 1200)
          break
        case 'STATUS':
          client.publish(eventsTopic, JSON.stringify({ type: 'STATUS', status: searchStatus, if1: if1 }))
          break
      }
    })
  })

  after(done => {
    db.flushdb(() => {
      db.quit()
      client.end(() => { done() })
    })
  })

  it('should start device search on /api/v1/device_search POST', done => {
    searchStatus = 'STARTED'
    chai.request(server).post('/api/v1/device_search').send({ command: 'START', start_addr: 1, stop_addr: 123 })
      .end((err, res) => {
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

  it('should get current device search status on /api/v1/device_search/status GET', done => {
    chai.request(server).get('/api/v1/device_search/status').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('status')
      res.body.status.should.equal(searchStatus)
      done()
    })
  })

  it('should stop device search on /api/v1/device_search POST', done => {
    chai.request(server).post('/api/v1/device_search').send({ command: 'STOP' }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)

      process.on('DeviceSearchStopped', () => done())
    })
  })

  it('should get device search results on /api/v1/device_search GET', done => {
    chai.request(server).get('/api/v1/device_search').end((err, res) => {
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

  it('should add device from search results to main db on /api/v1/device_search/save POST', done => {
    chai.request(server).post('/api/v1/device_search/save')
        .send({
          address: savedDevice.address,
          uuid: savedDevice.uuid,
          name: savedDevice.name,
          baudrate: 115200,
          subdevices: [{ address: '1', name: 'dev1' }]
        })
        .end((err, res) => {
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

  it('should get saved device on /api/v1/device/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/devices/${savedDevice.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(savedDevice)
      done()
    })
  })

  it('should not saved device with conflicting UUID on /api/v1/device_search/save POST', done => {
    chai.request(server).post('/api/v1/device_search/save')
        .send({ address: savedDevice.address, uuid: genUuid(), name: savedDevice.name, baudrate: 115200, subdevices: [] })
        .end((err, res) => {
          should.not.exist(err)
          should.exist(res)
          res.should.have.status(409)
          res.should.json
          res.body.should.be.a('object')
          res.body.should.have.property('success')
          res.body.success.should.equal(false)
          done()
        })
  })
})
