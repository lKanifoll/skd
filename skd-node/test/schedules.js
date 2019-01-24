process.env.NODE_ENV = 'test'

const chai = require('chai')
      chaiHttp = require('chai-http')
      path = require('path')
      server = require(path.join(__dirname, '../server'))
      genUuid = require('uuid/v1')
      redis = require('redis')
      config = require('config')
      intel = require('intel')
      luxon = require('luxon')

chai.use(chaiHttp)
const should = chai.should()

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.SCHEDULES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testSchedule = {
  uuid: genUuid(),
  name: 'test_schedule',
  calendar: {},
  intervals: [{ from: '9:00', to: '17.00' }]
}

// Setup calendar
let date = luxon.DateTime.local(luxon.DateTime.local().year)
const currentYear = date.year
while (date.year === currentYear) {
  if (date.weekday === 6 || date.weekday === 7) {
    testSchedule.calendar[`${date.day}.${date.month}`] = '0'
  } else {
    testSchedule.calendar[`${date.day}.${date.month}`] = '1'
  }
  date = date.plus({ days: 1 })
}
let calStr = ''
Object.keys(testSchedule.calendar).forEach((key, idx) => {
  calStr += ` ${key}`
  if (idx%30 === 0) {
    calStr += '\n'
  }
})
log.debug(`Created schedule calendar: ${calStr}`)

describe('schedules', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing redis before testing: ${err}`) }
      done()
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing redis after testing: ${err}`) }
    })
    done()
  })

  it('should add new schedule on /v1/schedules POST', done => {
    chai.request(server).post('/v1/schedules').send(testSchedule).end((err, res) => {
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

  it('should get schedule on /v1/schedules/<uuid> GET', done => {
    chai.request(server).get(`/v1/schedules/${testSchedule.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testSchedule)
      done()
    })
  })

  it('should delete schedule on /v1/schedules/<uuid> DELETE', done => {
    chai.request(server).delete(`/v1/schedules/${testSchedule.uuid}`).end((err, res) => {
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
