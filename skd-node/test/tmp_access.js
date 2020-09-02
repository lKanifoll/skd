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

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.TMP_ACCESS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testAccess = {
  uuid: genUuid().toUpperCase(),
  user_uuid: genUuid(),
  interval_from: '9:00',
  interval_to: '9:00',
  date: '21.07.2020',
  access_points: [genUuid(), genUuid()]
}

const testAccessControl = {
  uuid: testAccess.uuid.toLowerCase(),
  user_uuid: testAccess.user_uuid.toLowerCase(),
  interval_from: testAccess.interval_from,
  interval_to: testAccess.interval_to,
  date: testAccess.date,
  access_points: testAccess.access_points
}

for (let i=0; i<testAccessControl.access_points.length; i++) {
  testAccessControl.access_points[i] = testAccessControl.access_points[i].toLowerCase()
}

const update = {
  uuid: testAccessControl.uuid,
  user_uuid: testAccess.user_uuid,
  interval_from: '10:00',
  interval_to: '18:00',
  date: testAccess.date,
  access_points: [genUuid(), genUuid(), genUuid()]
}

describe('tmp_access', () => {
  before(done => {
    db.flushdb(err => done())
  })

  after(done => {
    db.flushdb(err => done())
  })

  it('should add new temporary access on /api/v1/tmp_access POST', done => {
    chai.request(server).post('/api/v1/tmp_access').send(testAccess).end((err, res) => {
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

  it('should get all temporary access on /api/v1/tmp_access GET', done => {
    chai.request(server).get('/api/v1/tmp_access').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.deep.equal(testAccessControl)
      done()
    })
  })

  it('should update temporary access data on /api/v1/tmp_access/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/tmp_access/${testAccess.uuid}`).send(update).end((err, res) => {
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

  it('should get temporary access on /api/v1/tmp_access/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/${testAccess.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(update)
      done()
    })
  })

  it('should get temporary access on /api/v1/tmp_access/by_user/<USER_UUID> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/by_user/${testAccess.user_uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.deep.equal(update)
      done()
    })
  })

  it('should get temporary access on /api/v1/tmp_access/by_date/<DATE> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/by_date/${testAccess.date}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.deep.equal(update)
      done()
    })
  })

  it('should get temporary access on /api/v1/tmp_access/by_user_and_date/<USER_UUID>/<DATE> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/by_user_and_date/${testAccess.user_uuid}/${testAccess.date}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.deep.equal(update)
      done()
    })
  })

  it('should delete temporary access on /api/v1/tmp_access/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/tmp_access/${testAccess.uuid}`).end((err, res) => {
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

  it('should get temporary access on /api/v1/tmp_access/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/${testAccess.uuid}`).end((err, res) => {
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

  it('should get temporary access on /api/v1/tmp_access/by_user/<USER_UUID> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/by_user/${testAccess.user_uuid}`).end((err, res) => {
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

  it('should get temporary access on /api/v1/tmp_access/by_date/<DATE> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/by_date/${testAccess.date}`).end((err, res) => {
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

  it('should get temporary access on /api/v1/tmp_access/by_date/<USER_UUID>/<DATE> GET', done => {
    chai.request(server).get(`/api/v1/tmp_access/by_user_and_date/${testAccess.user_uuid}/${testAccess.date}`).end((err, res) => {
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
