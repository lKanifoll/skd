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
    name: 'surname',
    type: 'string',
    display_name: 'Фамилия',
    required: true,
    default: true,
    show_in_search: true,
  }, {
    name: 'name',
    type: 'string',
    display_name: 'Имя',
    required: true,
    default: true,
    show_in_search: true,
  }, {
    name: 'second_name',
    type: 'string',
    display_name: 'Отчество',
    required: true,
    default: true,
    show_in_search: true,
  }
]

const newProperties = [
  {
    name: 'position',
    type: 'directory_entry',
    display_name: 'Должность',
    required: true,
    value_directory: 'Positions',
    show_in_search: true,
  }, {
    name: 'department',
    type: 'directory_entry',
    display_name: 'Подразделение',
    required: false,
    value_directory: 'Departments',
    show_in_search: false,
  }
]

const updatedProp = {
  name: 'super_department_int',
  type: 'integer',
  display_name: 'Идентификатор отдела',
  required: false,
  show_in_search: true
}

describe('staff properties', () => {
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
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get all properties on /api/v1/staff_properties GET', done => {
    chai.request(server).get('/api/v1/staff_properties').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.json
      res.should.have.status(200)
      res.body.should.be.a('array')

      const all = defaultProperties.concat(newProperties)
      res.body.should.deep.equal(all)
      done()
    })
  })

  it('should not delete default property on /api/v1/staff_properties/<name> DELETE', done => {
    chai.request(server).delete(`/api/v1/staff_properties/${defaultProperties[0].name}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(400)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      done()
    })
  })

  it('should delete property on /api/v1/staff_properties/<name> DELETE', done => {
    chai.request(server).delete(`/api/v1/staff_properties/${newProperties[0].name}`).end((err, res) => {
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

  it('should not get deleted property on /api/v1/staff_properties/<name> GET', done => {
    chai.request(server).get(`/api/v1/staff_properties/${newProperties[0].name}`).end((err, res) => {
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

  it('should not update default property name on /api/v1/staff_properties/<name> PUT', done => {
    chai.request(server).put(`/api/v1/staff_properties/${defaultProperties[0].name}`).send(updatedProp).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(400)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      done()
    })
  })

  it('should not update property name to existing one on /api/v1/staff_properties/<name> PUT', done => {
    chai.request(server).put(`/api/v1/staff_properties/${newProperties[1].name}`).send(defaultProperties[0]).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(409)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      done()
    })
  })

  it('should update property on /api/v1/staff_properties/<name> PUT', done => {
    chai.request(server).put(`/api/v1/staff_properties/${newProperties[1].name}`).send(updatedProp).end((err, res) => {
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

  it('should get property on /api/v1/staff_properties/<name> GET', done => {
    chai.request(server).get(`/api/v1/staff_properties/${updatedProp.name}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updatedProp)
      done()
    })
  })
})
