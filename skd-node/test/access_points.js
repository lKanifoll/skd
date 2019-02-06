process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const uuid = require('uuid/v1')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.CARDS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testDevice1 = {
  name: 'test device 1',
  uuid: uuid(),
  controller: config.serial,
  address: '0x12',
  subdevices: [{
    name: 'reader 0x1',
    address: '0x1',
    type: 'reader',
    access_point: ''
  }]
}

const testDevice2 = {
  uuid: uuid(),
  name: 'test device 2',
  controller: config.serial,
  address: '0x21',
  subdevices: [{
    name: 'reader 0x1',
    address: '0x1',
    type: 'reader',
    access_point: ''
  }]
}

const testPoint = {
  uuid: uuid(),
  name: 'Дверь в туалет',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice1.subdevices[0].address}`,
  side_a_terra: 'Офис',
  side_b_terra: 'Туалет',
  devices: []
}

const update = {
  uuid: testPoint.uuid,
  name: 'Дверь из проходной в офис',
  side_a_reader: testPoint.side_a_reader,
  side_b_reader: `${uuid()}:0x2`,
  side_a_terra: 'Офис',
  side_b_terra: 'Проходная',
  devices: []
}


describe('access_points', () => {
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

  it('sould add new access point on /api/v1/access_points POST', done => {
    chai.request(server).post('/api/v1/access_points').send(testPoint).end((err, res) => {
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

  it('sould get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testPoint)
      done()
    })
  })

  it('should modify access point on /api/v1/access_points/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/${testPoint.uuid}`).send(update).end((err, res) => {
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

  it('should get access point on /api/v1/access_points/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/access_points/${testPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(update)
      done()
    })
  })

  it('should delete access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testPoint.uuid}`).end((err, res) => {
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
