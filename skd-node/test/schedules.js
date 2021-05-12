process.env.NODE_ENV = 'test'

const chai = require('chai'),
      chaiHttp = require('chai-http'),
      path = require('path'),
      server = require(path.join(__dirname, '../server')),
      { v1: genUuid } = require('uuid'),
      redis = require('redis'),
      config = require('config'),
      intel = require('intel'),
      luxon = require('luxon')

chai.use(chaiHttp)
const should = chai.should()

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.SCHEDULES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

// Setup calendars
const genCalendars = (startYear, schedule) => {
  for (let i = 0; i < 3; ++i) {
    let date = luxon.DateTime.local(startYear + i)
    const currentYear = date.year
    schedule.calendars.push({ year: currentYear, calendar: {} })
    while (date.year === currentYear) {
      if (date.weekday === 6 || date.weekday === 7) {
        schedule.calendars[i].calendar[`${date.day}.${date.month}`] = '0'
      } else {
        schedule.calendars[i].calendar[`${date.day}.${date.month}`] = '1'
      }
      date = date.plus({ days: 1 })
    }
  }
}

const testSchedule = {
  uuid: genUuid(),
  name: 'test_schedule',
  calendars: [],
  access_intervals: {
    '0': [{ from: '9:00', to: '17.00' }],
    '1': [{ from: '9:00', to: '17.00' }],
    '2': [{ from: '9:00', to: '17.00' }],
    '3': [{ from: '9:00', to: '17.00' }],
    '4': [{ from: '9:00', to: '17.30' }]
  }
}

const updateSchedule = {
  uuid: testSchedule.uuid,
  name: 'test_schedule_update',
  calendars: [],
  access_intervals: {
    '0': [],
    '1': [{ from: '8:00', to: '17.00' }],
    '2': [{ from: '9:00', to: '17.00' }],
    '3': [{ from: '9:00', to: '17.00' }],
    '4': [{ from: '9:00', to: '17.30' }],
    '5': [{ from: '9:00', to: '17.30' }]
  }
}

genCalendars(luxon.DateTime.local().year - 2, testSchedule)
genCalendars(luxon.DateTime.local().year, updateSchedule)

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
      db.quit()
      done()
    })
  })

  it('should add new schedule on /api/v1/schedules POST', done => {
    testSchedule.uuid = testSchedule.uuid.toUpperCase()
    chai.request(server).post('/api/v1/schedules').send(testSchedule).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      testSchedule.uuid = testSchedule.uuid.toLocaleLowerCase()
      done()
    })
  })

  it('should get schedule on /api/v1/schedules/<uuid> GET', done => {
    chai.request(server).get(`/api/v1/schedules/${testSchedule.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testSchedule)
      done()
    })
  })

  it('should update schedule on /api/v1/schedules/<uuid> PUT', done => {
    chai.request(server).put(`/api/v1/schedules/${testSchedule.uuid}`).send(updateSchedule).end((err, res) => {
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

  it('should get all schedules on /api/v1/schedules/ GET', done => {
    chai.request(server).get('/api/v1/schedules').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.deep.equal(updateSchedule)
      done()
    })
  })

  it('should delete schedule on /api/v1/schedules/<uuid> DELETE', done => {
    chai.request(server).delete(`/api/v1/schedules/${testSchedule.uuid}`).end((err, res) => {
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
