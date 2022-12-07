process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const configurator = require(path.join(__dirname, '../util/configurator'))
const AuthUserModel = require(path.join(__dirname, '../nosql/auth-user'))
chai.use(chaiHttp)

const db = redis.createClient(config.redis_journal)
const log = intel.getLogger('TEST.ACCESS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testEvent = {
  reason: "ACCESS REQUEST",
  type: 'REQUEST',
  user_type: "staff",
  user_uuid: "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  user_name: "Сидоров Иван Петрович",
  access_point_uuid: "24164b6b-8ace-4d61-be8c-26372009e75f",
  access_point_name: "admin",
  timestamp: 1547561623000,
  uuid: "c4281990-18cf-11e9-829d-ad24a6ffd97e"
}

const testEvent1 = {
  reason: "ACCESS PROFILE",
  type: 'ALLOWED',
  user_type: "staff",
  user_uuid: "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  user_name: "Сидоров Иван Петрович",
  access_point_uuid: "24164b6b-8ace-4d61-be8c-26372009e75f",
  access_point_name: "admin",
  timestamp: 1547561651000,
  uuid: "58eded3d-f58e-487f-9d8d-7d3d0db56265"
}

const testEvent3 = {
  reason: "ACCESS REQUEST",
  type: 'REQUEST',
  "user_type": "staff",
  "user_uuid": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "user_name": "Сидоров Иван Петрович",
  "access_point_uuid": "24164b6b-8ace-4d61-be8c-26372009e75f",
  "access_point_name": "admin",
  "timestamp": 154756777000,
  "uuid": "a825f996-fe73-48b9-accb-9c2f4c835340"
}

const testEvent4 = {
  reason: "ACCESS REQUEST",
  type: 'REQUEST',
  "user_type": "staff",
  "user_uuid": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "user_name": "Сидоров Иван Петрович",
  "access_point_uuid": "24164b6b-8ace-4d61-be8c-26372009e75f",
  "access_point_name": "admin",
  "timestamp": 154756777000,
  "uuid": "c825f996-fe73-48b9-accb-9c2f4c835340",
  "user_terra": "user_terra",
  "card_code": "card_code",
  "from": "from",
  "to": "to",
  "tz_offset": 1,
  "from_side": "a",
  "car_number": "car_number",
  "pin": "ACCEPTED",
  "request_ts": 154756777000,
  "response_ts": 154756777000,
  "access_point_privilege": 1,
}

const testEvent5 = {
  reason: "ACCESS REQUEST",
  type: 'REQUEST',
  "user_type": "staff",
  "user_uuid": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "user_name": "Сидоров Иван Петрович",
  "access_point_uuid": "24164b6b-8ace-4d61-be8c-26372009e75f",
  "access_point_name": "admin",
  "timestamp": 154756777000,
  "uuid": "c825f996-fe73-48b9-accb-9c2f4c835340",
  "user_terra": "user_terra",
  "card_code": "card_code",
  "from": "from",
  "to": "to",
  "tz_offset": 1,
  "from_side": "a",
  "car_number": "car_number",
  "pin": "ACCEPTED",
  "request_ts": 154756777000,
  "response_ts": 154756777000,
  "access_point_privilege": 1,
}

const events = [testEvent, testEvent1, testEvent3]

const writeEvent = event => {
  return new Promise(resolve => {
    db.multi()
    .hmset(`access_event:${event.uuid}`, event, err => {
      if (err) { log.error(`Error writing event data to db: ${err}`) }
    })
    .zadd(`access`, Number.parseInt(event.timestamp, 10), event.uuid, err => {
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
describe('access_events', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing redis before testing: ${err}`)) }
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

  it('should get access events count in time interval on /api/v1/access_events/count?from=<unix_time>&to=<unix_time> GET', done => {
    chai.request(server).get(`/api/v1/access_events/count?from=1547561500000&to=1547561823000`).end((err, res) => {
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

  it('should get access events in time interval in reverse order on /api/v1/access_events?from=<unix_time>&to=<unix_time>&page_size=100 GET', done => {
    chai.request(server).get(`/api/v1/access_events?from=1547561500000&to=1547561823000&page_size=100`).end((err, res) => {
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

  it('should get access event by UUID on /api/v1/access_events/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/access_events/${testEvent.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testEvent)
      done()
    })
  })

  it('should create user access events', done => {
    chai.request(server)
    .post('/api/v1/access_events/user_defined')
    .set({ "Authorization": `Bearer ${token}` })
    .send(testEvent4).end((err, res) => {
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
    .put(`/api/v1/access_events/user_defined/${testEvent4.uuid}`)
    .set({ "Authorization": `Bearer ${token}` })
    .send(testEvent5)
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
    .delete(`/api/v1/access_events/user_defined/${testEvent5.uuid}`)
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

  it('should create user access events without uuid', done => {
    delete testEvent4.uuid
    chai.request(server)
    .post('/api/v1/access_events/user_defined')
    .set({ "Authorization": `Bearer ${token}` })
    .send(testEvent4).end((err, res) => {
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
