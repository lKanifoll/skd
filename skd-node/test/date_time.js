process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const fs = require('fs')

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.NETWORK')
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic
let client = null
let timezone = ''

describe('date_time', () => {
  before(done => {
    // Get timezone
    timezone = fs.readFileSync('/etc/timezone').toString().trim()

    // Configure MQTT to emulate success reply on set
    client = mqtt.connect(config.mqtt_server)
    client.on('connect', () => {
      log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
      client.subscribe(setTopic, err => {
        if (err) { log.error(`Error subscribing to topic "${setTopic}": ${err}`); return }
        log.info(`Successfully subscribed to config reply topic "${setTopic}"`)
        done()
      })
    })
    client.on('error', err => {
      log.error(`MQTT error: ${err}`)
    })
    client.on('message', (topic, message) => {
      if (topic === setTopic) {
        const request = JSON.parse(message)
        const reply = {
          req_id: request.req_id,
          type: 'DATE/TIME',
          success: true
        }
        client.publish(replyTopic, JSON.stringify(reply), { qos: 2 })
      }
    })
  })

  after(done => {
    client.end(() => { done() })
  })

  it('should return current date time on /api/v1/date_time GET', done => {
    chai.request(server).get('/api/v1/date_time').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('timestamp')
      res.body.timestamp.should.be.a('number')
      res.body.should.have.property('timezone')
      res.body.timezone.should.be.a('string')
      res.body.timezone.should.equal(timezone)
      done()
    })
  })

  it('should set specified date/time on /api/v1/date_time POST', done => {
    chai.request(server).post('/api/v1/date_time')
    .send({ ntp: false, timestamp: (new Date).getTime(), timezone: 'Europe/Moscow' })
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
})
