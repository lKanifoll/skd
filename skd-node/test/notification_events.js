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
const { rejects } = require('assert')
const configurator = require(path.join(__dirname, '../util/configurator'))
const AuthUserModel = require(path.join(__dirname, '../nosql/auth-user'))
chai.use(chaiHttp)

const db = redis.createClient(config.redis_journal)
const log = intel.getLogger('TEST.NOTIFICATION')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testEvent = {
  uuid: genUuid(),
  timestamp: 1575362117389,
  type: 'INFO',
  controller: config.serial,
  reason: 'REST API сервер запущен'
}

const testEvent1 = {
  uuid: genUuid(),
  timestamp: 1575362117400,
  type: 'INFO',
  controller: config.serial,
  reason: 'REST API сервер запущен'
}

const testEvent2 = {
  uuid: genUuid(),
  timestamp: 1575362556678,
  type: 'INFO',
  controller: config.serial,
  reason: 'REST API сервер запущен'
}

const testEvent3 = {
  uuid: genUuid(),
  timestamp: 1575362556678,
  type: 'INFO',
  controller: config.serial,
  reason: 'REST API сервер запущен',
  source_type: 'HARDWARE',
  source: genUuid(),
}

const testEvent4 = {
  uuid: genUuid(),
  timestamp: 1575362556678,
  type: 'INFO',
  controller: config.serial,
  reason: 'REST API сервер запущен',
  source_type: 'HARDWARE',
  source: genUuid(),
}

const events = [testEvent, testEvent1, testEvent2]

const writeEvent = event => {
  return new Promise(resolve => {
    db.multi()
    .hmset(`notification_event:${event.uuid}`, event, err => {
      if (err) { log.error(`Error writing event data to db: ${err}`) }
    })
    .zadd('notification', Number.parseInt(event.timestamp, 10), event.uuid, err => {
      if (err) { log.error(`Error adding event to db list: ${err}`) }
    })
    .exec((err, result) => {
      if (err) { log.error(`Error writing event to db: ${err}`) }
      else {
        for (const res of result) {
          if (res instanceof redis.RedisError) {
            log.error(`Error writing event to db: ${res}`)
          }
        }
      }
      resolve()
    })
  })
}

let token
describe('notification_events', () => {
  before(async () => {
    await new Promise(resolve => {
      db.flushdb(err => {
        if (err) { rejects(new Error(`Error flushing redis before testing: ${err}`)) }
        else { resolve() }
      })
    })

    await AuthUserModel.createDefault()

    // Needed to avoid captcha checker
    configurator.is_basic_licence = false

    // Store admin token
    const res = await chai.request(server).post('/api/v1/login').send({ login: 'admin', password: 'abc12345' })
    token = res.body.token

    return Promise.all(events.map(event => writeEvent(event)))
  })

  it('should get notification events count in time interval on /api/v1/notification_events/count?from=<unix_time>&to=<unix_time> GET', done => {
    chai.request(server).get(`/api/v1/notification_events/count?from=1575362110000&to=1575362118000`).end((err, res) => {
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

  it('should get notification events in time interval in reverse order on /api/v1/notification_events?from=<unix_time>&to=<unix_time>&page_size=100 GET', done => {
    chai.request(server).get(`/api/v1/notification_events?from=1575362110000&to=1575362118000&page_size=100`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('events')
      res.body.events.length.should.equal(2)
      res.body.events[0].should.be.a('object')
      res.body.events[0].should.deep.equal(testEvent1)
      res.body.events[1].should.be.a('object')
      res.body.events[1].should.deep.equal(testEvent)
      done()
    })
  })

  it('should get notification event by UUID on /api/v1/notification_events/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/notification_events/${testEvent.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testEvent)
      done()
    })
  })

  it('should create user notification events', done => {
    chai.request(server)
    .post('/api/v1/notification_events/user_defined')
    .set({ "Authorization": `Bearer ${token}` })
    .send(testEvent3).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

it('should modify event', done => {
    chai.request(server)
    .put(`/api/v1/notification_events/user_defined/${testEvent3.uuid}`)
    .set({ "Authorization": `Bearer ${token}` })
    .send(testEvent4)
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

it('should delete event', done => {
    chai.request(server)
    .delete(`/api/v1/notification_events/user_defined/${testEvent4.uuid}`)
    .set({ "Authorization": `Bearer ${token}` })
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

  it('should create user notification events without uuid', done => {
    delete testEvent3.uuid
    chai.request(server)
    .post('/api/v1/notification_events/user_defined')
    .set({ "Authorization": `Bearer ${token}` })
    .send(testEvent3).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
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

})
