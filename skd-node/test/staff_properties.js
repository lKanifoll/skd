process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.STAFF-PROPERTIES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const defaultProperties = [
  {
    name: 'name',
    type: 'string',
    required: true
  }, {
    name: 'second_name',
    type: 'string',
    required: true
  }, {
    name: 'surname',
    type: 'string',
    required: true
  }
]

const newProperties = [
  {
    name: 'position',
    type: 'directory_entry',
    required: true
  }, {
    name: 'department',
    type: 'directory_entry',
    required: false
  }
]

describe('directories', () => {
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

  it('should get default properties on /api/v1/staff_properties GET', done => {
    chai.request(server).get(`/api/v1/staff_properties/`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.should.deep.equal(defaultProperties)
      done()
    })
  })

  it('should add new properties on /api/v1/staff_properties POST', done => {
    chai.request(server).post(`/api/v1/staff_properties`).send(newProperties).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(newProperties)
      done()
    })
  })
})
