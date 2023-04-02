process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const { v1 :genUuid } = require('uuid')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.ACCESS_PROFILES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testProfile = {
  uuid: 'e3c862a1-18a0-4f50-95a1-4e0d0825ee25',
  name: 'Test profile',
  access_points: [{
    uuid: 'f36fd50e-0c41-4905-859a-8e31543ef8cc',
    schedule_uuid: 'c70c3391-c7a0-4e6f-93d7-586298eb6a86',
    floors: { 'c70c3391-c7a0-4e6f-93d7-586298eb6a86': '1:1'}
  }]
}

const update = {
  uuid: testProfile.uuid,
  name: 'Updated test profile',
  access_points: [{
    uuid: genUuid(),
    schedule_uuid: genUuid(),
    floors: {},
  }]
}

function makeUpper(profile) {
  profile.uuid = profile.uuid.toUpperCase()
  profile.access_points.forEach(item => {
    item.uuid = item.uuid.toUpperCase()
    item.schedule_uuid = item.schedule_uuid.toUpperCase()
  })
}

function makeLower(profile) {
  profile.uuid = profile.uuid.toLowerCase()
  profile.access_points.forEach(item => {
    item.uuid = item.uuid.toLowerCase()
    item.schedule_uuid = item.schedule_uuid.toLowerCase()
  })
}

describe('access_profiles', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      const multi = db.multi()
      multi.mset(`access_point:${update.access_points[0].uuid}`, 'test', `schedule:data:${update.access_points[0].schedule_uuid}`, 'test')
      multi.mset(`access_point:${testProfile.access_points[0].uuid}`, 'test', `schedule:data:${testProfile.access_points[0].schedule_uuid}`, 'test')
      multi.exec(() => done())
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      db.quit(done)
    })
  })

  it('should add new access profile on /api/v1/access_profiles POST', done => {
    makeUpper(testProfile)
    chai.request(server).post('/api/v1/access_profiles').send(testProfile).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      makeLower(testProfile)
      done()
    })
  })

  it('should get all access profiles on /api/v1/access_profiles GET', done => {
    chai.request(server).get('/api/v1/access_profiles').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.deep.equal(testProfile)
      done()
    })
  })

  it('should update access profile data on /api/v1/access_profiles/<UUID> PUT', done => {
    makeUpper(update)
    chai.request(server).put(`/api/v1/access_profiles/${testProfile.uuid}`).send(update).end((err, res) => {
      makeLower(update)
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

  it('should get access profile on /api/v1/access_profiles/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/access_profiles/${testProfile.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(update)
      done()
    })
  })

  it('should delete access profile on /api/v1/access_profiles/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_profiles/${testProfile.uuid}`).end((err, res) => {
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
