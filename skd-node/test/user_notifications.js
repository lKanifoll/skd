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

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.USER_NOTIFICATIONS')
db.on('error', err => log.error(`Redis error: ${err}`))

const testNotification = {
  uuid: genUuid(),
  signal_up_notification_type: 'ALERT',
  signal_down_notification_type: 'INFO',
  error_code: 4001,
  reason: 'Пожар',
  signal_input_device: genUuid() + ':/input/1'
}

const updateNotification = {
  uuid: testNotification.uuid,
  signal_up_notification_type: 'INFO',
  signal_down_notification_type: 'ALERT',
  error_code: 4002,
  reason: 'Потеря питания',
  signal_input_device: genUuid() + ':/input/2'
}

describe('user_notifications', () => {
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

  it('should add new user notification on /api/v1/notification_events/user_defined_notifications POST', done => {
    chai.request(server).post('/api/v1/notification_events/user_defined_notifications/').send(testNotification).end((err, res) => {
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

  it('should get all user notifications on /api/v1/notification_events/user_defined_notifications GET', done => {
    chai.request(server).get('/api/v1/notification_events/user_defined_notifications/').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.deep.equal(testNotification)
      done()
    })
  })

  it('should update user notification on /api/v1/notification_events/user_defined_notifications/<UUID> PUT', done => {
    chai.request(server).put('/api/v1/notification_events/user_defined_notifications/' + testNotification.uuid).send(updateNotification).end((err, res) => {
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

  it('should get user notification on /api/v1/notification_events/user_defined_notifications/<UUID> GET', done => {
    chai.request(server).get('/api/v1/notification_events/user_defined_notifications/' + testNotification.uuid).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateNotification)
      done()
    })
  })

  it('should delete user notification on /api/v1/notification_events/user_defined_notifications/<UUID> DELETE', done => {
    chai.request(server).delete('/api/v1/notification_events/user_defined_notifications/' + testNotification.uuid).end((err, res) => {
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

  it('should not find user notification on deleted /api/v1/notification_events/user_defined_notifications/<UUID> GET', done => {
    chai.request(server).get('/api/v1/notification_events/user_defined_notifications/' + testNotification.uuid).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(404)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      done()
    })
  })
})
