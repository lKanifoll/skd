process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.DEVICE_SEARCH')
const cmdTopic = '/' + config.serial + config.device_search_cmd
const eventsTopic = '/' + config.serial + config.device_search_events

let client
let searchStatus = 'STOPPED'

describe('device_search', () => {
  before(done => {
    client = mqtt.connect(config.mqtt_server)
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      client.subscribe(cmdTopic, err => {
        if (err) {
          log.error(`Error subscribing on "${cmdTopic}": ${err}`)
        }
        done()
      })
    })

    client.on('message', (_topic, message) => {
      const command = JSON.parse(message)
      switch(command.type) {
        case 'START':
          searchStatus = 'STARTED'
          client.publish(eventsTopic, JSON.stringify({ req_id: command.req_id, type: 'START', success: true }))
          break
        case 'STOP':
          searchStatus = 'STOPPED'
          client.publish(eventsTopic, JSON.stringify({ req_id: command.req_id, type: 'STOP', success: true }))
          break
        case 'STATUS':
          client.publish(eventsTopic, JSON.stringify({ type: 'STATUS', status: searchStatus }))
          break
      }
    })
  })

  after(done => {
    client.end(() => { done() })
  })

  it('should start device search on /api/v1/device_search POST', done => {
    chai.request(server).post('/api/v1/device_search').send({ command: 'START' }).end((err, res) => {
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
      done()
    })
  })
})
