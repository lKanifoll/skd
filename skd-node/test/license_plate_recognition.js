process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const { redis_main } = require('config')
const intel = require('intel')
const genUuid = require('uuid/v1')

chai.use(chaiHttp)

const db = redis.createClient(redis_main)
const log = intel.getLogger('TEST.LPR')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testObj = {
  uuid: genUuid(),
  controller: genUuid(),
  onvif_url: '',
  type: 'RVI'
}

const updateObj = {
  uuid: testObj.uuid,
  controller: genUuid(),
  onvif_url: '',
  type: 'standard ONVIF'
}

function standardAnswer(err, res, done) {
  should.not.exist(err)
  should.exist(res)
  res.should.have.status(200)
  res.should.json
  res.body.should.be.a('object')
  res.body.should.have.property('success')
  res.body.success.should.equal(true)
  done()
}

describe('license_plate_recognition', () => {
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

  it('should add new image on /api/v1/license_plate_recognition POST', done => {
    chai.request(server).post(`/api/v1/license_plate_recognition`).send(testObj)
      .then(res => {
        should.exist(res)
        res.should.have.status(201)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)
        done()
      })
      .catch(err => {
        done(err)
      })
  })

  it('should get LPR on /api/v1/license_plate_recognition/<id> GET', done => {
    chai.request(server).get(`/api/v1/license_plate_recognition/${testObj.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testObj)
      done()
    })
  })

  it('should get LPR on /api/v1/license_plate_recognition/by_controller/<id> GET', done => {
    chai.request(server).get(`/api/v1/license_plate_recognition/by_controller/${testObj.controller}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testObj)
      done()
    })
  })

  it('should modify LPR on /api/v1/license_plate_recognition/<id> PUT', done => {
    chai.request(server).put(`/api/v1/license_plate_recognition/${testObj.uuid}`).send(updateObj).end((err, res) => standardAnswer(err, res, done))
  })

  it('should list all LPR on /api/v1/license_plate_recognition GET', done => {
    chai.request(server).get('/api/v1/license_plate_recognition').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(updateObj)
      done()
    })
  })

  it('should delete LPR on /api/v1/license_plate_recognition/<id> DELETE', done => {
    chai.request(server).delete(`/api/v1/license_plate_recognition/${testObj.uuid}`).end((err, res) => standardAnswer(err, res, done))
  })
})
