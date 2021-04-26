process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const mqtt = require('mqtt')
chai.use(chaiHttp)

const db = redis.createClient(config.redis_private)
const log = intel.getLogger('TEST.RS_485')
db.on('error', err => { log.error(`Redis error: ${err}`) })
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic

const testConfig = {
  'baudrate-line1': 115200,
  'baudrate-line2': 115200,
  'interval-line1': 15,
  'interval-line2': 15,
  'err-time-line1': 200,
  'err-time-line2': 200
}

const newConfig = {
  'baudrate-line1': 115200,
  'baudrate-line2': 115200,
  'interval-line1': 30,
  'interval-line2': 30,
  'err-time-line1': 300,
  'err-time-line2': 300
}

// Mqtt imitator client
const client = mqtt.connect(config.mqtt_server)
client.on('connect', () => {
  client.subscribe(setTopic)
})
client.on('message', (_topic, message) => {
  const req = JSON.parse(message)
  client.publish(replyTopic, JSON.stringify({ req_id: req.req_id, success: true }))
})

describe('rs_485', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing db: ${err}`) }
      db.hmset('osdp-config', testConfig, err => {
        if (err) { log.error(`Error setting test OSDP configuration: ${err}`) }
        done()
      })
    })
  })

  after(done => {
    db.flushdb(() => { db.quit(); done() })
  })

  it('should get OSDP configuration on /api/v1/osdp/config GET', done => {
    chai.request(server).get('/api/v1/osdp/config').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testConfig)
      done()
    })
  })

  it('should set OSDP configuration on /api/v1/osdp/config POST', done => {
    chai.request(server).post('/api/v1/osdp/config').send(newConfig).end((err, res) => {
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
