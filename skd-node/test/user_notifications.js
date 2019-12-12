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

  it('should add new user_notification on /api/v1/notification_events/user_defined_notifications POST', done => {
    chai.request(server).post('/api/v1/notification_events/user_defined_notifications/').send(testNotification).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.propery('success')
      res.body.success.should.equeal(true)
      done()
    })
  })
})
