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
const deepEqualInAnyOrder = require('deep-equal-in-any-order')

chai.use(chaiHttp)
chai.use(deepEqualInAnyOrder)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.USER_NOTIFICATIONS')
db.on('error', err => log.error(`Redis error: ${err}`))

const input1 = {
  uuid: genUuid(),
  name: 'SENS1',
  address: '/input/1'
}

const input2 = {
  uuid: genUuid(),
  name: 'SENS2',
  address: '/input/2'
}

const testNotification = {
  uuid: genUuid(),
  signal_up_notification_type: 'ALERT',
  signal_down_notification_type: 'INFO',
  error_code: 4001,
  signal_up_notification_reason: 'Пожар',
  signal_down_notification_reason: 'Пожар устранён',
  signal_input_devices: [input1.uuid + ':' + input1.address]
}

const updateNotification = {
  uuid: testNotification.uuid,
  signal_up_notification_type: 'INFO',
  signal_down_notification_type: 'ALERT',
  error_code: 4002,
  signal_up_notification_reason: 'Потеря питания',
  signal_down_notification_reason: 'Питание восстановлено',
  signal_input_devices: [input1.uuid + ':' + input1.address, input2.uuid + ':' + input2.address]
}

describe('user_notifications', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      // Create subdevices
      const multi = db.multi()
      multi.select(config.redis_config.db)
      const devices = [input1, input2]
      devices.forEach(sub => multi.hmset('device_subdev:' + sub.uuid + ':' + sub.address, sub))
      multi.select(config.redis_main.db)
      multi.exec(err => {
        if (err) { throw new Error(`Error creating fake subdevices: ${err}`) }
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
      res.body[0].should.deep.equalInAnyOrder(testNotification)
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
      res.body.should.deep.equalInAnyOrder(updateNotification)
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
