process.env.NODE_ENV = 'test'

const chai = require('chai')
      chaiHttp = require('chai-http')
      path = require('path')
      server = require(path.join(__dirname, '../server'))
      uuid = require('uuid/v1')
      redis = require('redis')
      config = require('config')
      intel = require('intel')

chai.use(chaiHttp)
const should = chai.should()

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.STAFF')
db.on('error', err => { log.error(`Redis error: ${err}`) })

testCards = [
  { code: 111111, privilege: 1, user_uuid: '', comment: 'test_card' },
  { code: 222222, privilege: 1, user_uuid: '', comment: 'test_card' },
  { code: 333333, privilege: 1, user_uuid: '', comment: 'test_card' },
  { code: 999999, privilege: 1, user_uuid: '', comment: 'test_card' }
]

const testEmployee = {
  'uuid': uuid(),
  'name': 'mocha_test_name',
  'second_name': 'mocha_test_second_name',
  'surname': 'mocha_test_surname',
  'position': 'mocha_test_position',
  'department': 'mocha_test_department',
  'access_profile': 'mocha_test_access_profile',
  'access_point': '',
  'cards': [222222, 111111, 333333]
}

const modifiedEmployee = {
  'uuid': testEmployee.uuid,
  'name': 'mocha_test_name_modified',
  'second_name': 'mocha_test_second_name_modified',
  'surname': 'mocha_test_surname_modified',
  'position': 'mocha_test_position_modified',
  'department': 'mocha_test_department_modified',
  'access_profile': 'mocha_test_access_profile_modified',
  'access_point': 'mocha_test_access_point_modified',
  'cards': [999999, 111111]
}

describe('staff', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing redis before testing: ${err}`); return }
      const promises = testCards.map(card => new Promise((resolve, reject) => {
        db.hmset(`card:${card.code}`, card, err => {
          if (err) { log.error(`Error adding card ${card.code} to db: ${err}`); reject() }
          else { resolve() }
        })
      }))

      Promise.all(promises).then(() => {
        log.debug('Cards added')
        done()
      })
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing redis after testing: ${err}`) }
      db.quit()
      done()
    })
  })

  it('should return 400 error on /api/v1/staff POST with employee that has non-existent cards', done => {
    testEmployee.cards.push(555555)
    chai.request(server).post('/api/v1/staff').send(testEmployee).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(400)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)

      testEmployee.cards.pop()
      done()
    })
  })


  it('should add new employee on /api/v1/staff POST', done => {
    chai.request(server).post('/api/v1/staff').send(testEmployee).end((err, res) => {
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

  it('should get employee on /api/v1/staff/<uuid> GET', done => {
    chai.request(server).get(`/api/v1/staff/${testEmployee.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testEmployee)
      done()
    })
  })

  it('should search for staff by *<surname>*<name>*<second_name>* on /api/v1/staff GET with appropriate search query', done => {
    chai.request(server).get(`/api/v1/staff/`).query({ surname: 'mocha_test' }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.deep.equal(testEmployee)
      done()
    })
  })

  it('should search for staff by *<name>* on /api/v1/staff GET with appropriate search query', done => {
    chai.request(server).get(`/api/v1/staff/`).query({ name: 'name' }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.deep.equal(testEmployee)
      done()
    })
  })

  it('should search for staff by <department>* on /api/v1/staff GET with appropriate search request in body', done => {
    chai.request(server).get(`/api/v1/staff/`).query({ department: 'mocha_test_dep' }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.deep.equal(testEmployee)
      done()
    })
  })

  it('should return 400 error on /api/v1/staff/<uuid> PUT with employee that has non-existent card(s)', done => {
    modifiedEmployee.cards.push(555555)
    chai.request(server).put(`/api/v1/staff/${testEmployee.uuid}`).send(modifiedEmployee).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(400)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)

      modifiedEmployee.cards.pop(555555)
      done()
    })
  })

  it('should modify employee on /api/v1/staff/<uuid> PUT', done => {
    chai.request(server).put(`/api/v1/staff/${testEmployee.uuid}`).send(modifiedEmployee).end((err, res) => {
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

  it('should get employee on /api/v1/staff GET', done => {
    chai.request(server).get('/api/v1/staff/').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.deep.equal(modifiedEmployee)
      done()
    })
  })

  it('should delete employee on /api/v1/staff/<uuid> DELETE', done => {
    chai.request(server).delete(`/api/v1/staff/${testEmployee.uuid}`).end((err, res) => {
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
