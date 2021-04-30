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
const log = intel.getLogger('TEST.ACCESS_POINTS_AUTOMATION')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testAuto = {
  uuid: genUuid(),
  name: 'Alarm Unblock',
  access_points: [genUuid(), genUuid()],
  access_points_state: 'UNBLOCKED',
  code: 12,
  sensor_type: 'NC'
}

const update = {
  ...testAuto,
  name: 'Alarm Unblock updated',
  access_points: [genUuid(), genUuid()],
  access_points_state: 'NORMAL',
  sensor: genUuid() + ':' + '/input/2',
  sensor_type: 'NO',
  sensor_line_control: true,
  return_to_initial_state: false
}

describe('access_points_automations', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      done()
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      done()
    })
  })

  it('should add new access points automation on /api/v1/access_points_automations POST', done => {
    chai.request(server).post('/api/v1/access_points_automations').send(testAuto).end((err, res) => {
      testAuto.access_points = testAuto.access_points.map(point => point.toLowerCase())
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

  it('should get all access points automations on /api/v1/access_points_automations GET', done => {
    chai.request(server).get('/api/v1/access_points_automations').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testAuto)
      done()
    })
  })

  it('should update access points automation on /api/v1/access_points_automations PUT', done => {
    chai.request(server).put('/api/v1/access_points_automations/' + testAuto.uuid).send(update).end((err, res) => {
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

  it('should access points automation on /api/v1/access_points_automations/<UUID> GET', done => {
    chai.request(server).get('/api/v1/access_points_automations/' + update.uuid).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(update)
      done()
    })
  })

  it('should delete access points automation on /api/v1/access_points_automations/<UUID> DELETE', done => {
    chai.request(server).delete('/api/v1/access_points_automations/' + testAuto.uuid).end((err, res) => {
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
