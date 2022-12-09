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
const log = intel.getLogger('TEST.AUDIT')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testEvent = {
  "type": "MODIFY",
  "object_type": "staff",
  "object_id": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "object_name": "Сидоров Иван Петрович",
  "author_id": "admin",
  "author_name": "admin",
  timestamp: 1547561623000,
  "uuid": "c4281990-18cf-11e9-829d-ad24a6ffd97e"
}

const testEvent1 = {
  "type": "MODIFY",
  "object_type": "staff",
  "object_id": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "object_name": "Сидоров Иван Петрович",
  "author_id": "admin",
  "author_name": "admin",
  timestamp: 1547561651000,
  "uuid": "58eded3d-f58e-487f-9d8d-7d3d0db56265"
}

const testEvent2 = {
  "type": "DELETE",
  "object_type": "staff",
  "object_id": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "object_name": "Сидоров Иван Петрович",
  "author_id": "admin",
  "author_name": "admin",
  timestamp: 154756777000,
  "uuid": "a825f996-fe73-48b9-accb-9c2f4c835340"
}

const testEvent3 = {
  "reason": "string",
  "type": "MODIFY",
  "object_type": "staff",
  "object_id": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "object_name": "Сидоров Иван Петрович",
  "author_id": "admin",
  "author_name": "admin",
  timestamp: 1547561623000,
  "uuid": "c4281990-18cf-11c9-829d-ad24a6ffd97e"
}

const testEvent4 = {
  "reason": "string",
  "type": "MODIFY",
  "object_type": "staff",
  "object_id": "ccfa32d0-17fb-11e9-8e6c-17e0493cbd93",
  "object_name": "Сидоров Иван Петрович",
  "author_id": "admin",
  "author_name": "admin",
  "uuid": "a4281990-18cf-11c9-829d-ad24a6ffd97e",
  timestamp: 1547561623000,
}

const events = [testEvent, testEvent1, testEvent2]

const writeEvent = event => {
  return new Promise(resolve => {
    db.multi()
    .hmset(`audit_event:${event.uuid}`, event, err => {
      if (err) { log.error(`Error writing event data to db: ${err}`) }
    })
    .zadd(`audit`, Number.parseInt(event.timestamp, 10), event.uuid, err => {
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
describe('audit_events', () => {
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
    const res = await chai.request(server).post('/api/v1/login').send({ login: 'admin', password: 'abc12345' })
    token = res.body.token

    return Promise.all(events.map(event => writeEvent(event)))
  })

  it('should get audit events count in time interval on /api/v1/audit_events/count?from=<unix_time>&to=<unix_time> GET', done => {
    chai.request(server).get(`/api/v1/audit_events/count?from=1547561500000&to=1547561823000`).end((err, res) => {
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

  it('should get audit events in time interval in reverse order on /api/v1/audit_events?from=<unix_time>&to=<unix_time>&page_size=1 GET', done => {
    chai.request(server).get(`/api/v1/audit_events?from=1547561500000&to=1547561823000&page_size=1`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('cursor')
      res.body.cursor.should.be.a('string')
      res.body.cursor.should.be.equal(testEvent.uuid)
      res.body.should.have.property('events')
      res.body.events.should.be.a('array')
      res.body.events.length.should.equal(1)
      res.body.events[0].should.be.a('object')
      res.body.events[0].should.deep.equal(testEvent1)
      done()
    })
  })

  it('should get audit event by UUID on /api/v1/audit_events/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/audit_events/${testEvent.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testEvent)
      done()
    })
  })

  it('should create user audit events', done => {
      chai.request(server)
      .post('/api/v1/audit_events/user_defined')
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
      .put(`/api/v1/audit_events/user_defined/${testEvent3.uuid}`)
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
      .delete(`/api/v1/audit_events/user_defined/${testEvent4.uuid}`)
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

    it('should create user audit events without uuid', done => {
      delete testEvent3.uuid
      chai.request(server)
      .post('/api/v1/audit_events/user_defined')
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
