process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const { redis_main } = require('config')
const intel = require('intel')
const { v1: genUuid } = require('uuid')
const BiometryModel = require(path.join(__dirname, '../nosql/biometry'))

chai.use(chaiHttp)

const db = redis.createClient(redis_main)
const log = intel.getLogger('TEST.BIOMETRY')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testObj = {
  uuid: genUuid(),
  serial: '1111',
  name: 'First',
  model: 'BioSmart 5M',
  controller: genUuid(),
  ip: '198.100.255.255',
  identification_method: 'bio',
  subdevice: ''
}

const updateObj = {
  uuid: testObj.uuid,
  serial: '1111',
  name: 'Second',
  model: 'BioSmart 5M',
  controller: genUuid(),
  ip: '198.100.255.245',
  identification_method: 'bio',
  subdevice: ''
}

const biometryCardCode = {
  user_uuid: testObj.uuid,
  card_code: '124'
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

describe('biometry', () => {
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

  it('should get biometry supported models on /api/v1/biometry/models GET', done => {
    chai.request(server).get('/api/v1/biometry/models').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.should.deep.equal(BiometryModel.MODELS)
      done()
    })
  })

  it('should add new image on /api/v1/biometry POST', () => {
    return chai.request(server).post(`/api/v1/biometry`).send(testObj)
      .then(res => {
        should.exist(res)
        res.should.have.status(201)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)
      })
  })

  it('should add new card code on /api/v1/biometry/card_code POST', () => {
    return chai.request(server).post(`/api/v1/biometry/card_code`).send(biometryCardCode)
      .then(res => {
        should.exist(res)
        res.should.have.status(200)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)
      })
  })

  it('should get biometry on /api/v1/biometry/<id> GET', done => {
    chai.request(server).get(`/api/v1/biometry/${testObj.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testObj)
      done()
    })
  })

  it('should modify biometry on /api/v1/biometry/<id> PUT', done => {
    chai.request(server).put(`/api/v1/biometry/${testObj.uuid}`).send(updateObj).end((err, res) => standardAnswer(err, res, done))
  })

  it('should list all biometry on /api/v1/biometry GET', done => {
    chai.request(server).get('/api/v1/biometry').end((err, res) => {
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

  it('should add new card code on /api/v1/biometry/card_code/<id> DELETE', () => {
    return chai.request(server).delete(`/api/v1/biometry/card_code/${testObj.uuid}`)
      .then(res => {
        should.exist(res)
        res.should.have.status(200)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)
      })
  })

  it('should delete biometry on /api/v1/biometry/<id> DELETE', done => {
    chai.request(server).delete(`/api/v1/biometry/${testObj.uuid}`).end((err, res) => standardAnswer(err, res, done))
  })
})
