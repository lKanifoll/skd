process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const { v1: genUuid } = require('uuid')
const deepEqualInAnyOrder = require('deep-equal-in-any-order')

chai.use(chaiHttp)
chai.use(deepEqualInAnyOrder)
const should = chai.should()

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.STAFF')
db.on('error', err => log.critical(`Redis error: ${err}`))

const testIdentifiers = [
  { code: '111111', format: 'qr', privilege: 1, user_uuid: '', comment: 'test_identifier' },
  { code: '222222', format: 'qr', privilege: 1, user_uuid: '', comment: 'test_identifier' },
  { code: '333333', format: 'qr', privilege: 1, user_uuid: '', comment: 'test_identifier' },
  { code: '999999999999', format: 'barcode', privilege: 1, user_uuid: '', comment: 'test_identifier' },
  { code: '111111111111', format: 'barcode', privilege: 1, user_uuid: '', comment: 'test_identifier' },
]

const testVisitor1 = {
  uuid: genUuid(),
  identifier_format: 'qr',
  name: 'Никита',
  second_name: 'Федрович',
  surname: 'Иванов',
  access_profiles: [],
  banned: false,
  company: 'Google',
  code: '111111',
  image_hash: '',
  status: 'ACTIVE:INNER',
  comment: '',
  car_number: '123456',
  pin: '',
  biometry: {},
  cards: [],
}


const profiles = []
for (let i = 0; i < 100; i++) {
  profiles.push({ uuid: genUuid(), name: `Профиль ${i}`, rev_id: 0 })
}

const testVisitor2 = {
  uuid: genUuid(),
  identifier_format: 'barcode',
  name: 'Семен',
  second_name: 'Игоревич',
  surname: 'Иванов',
  access_profiles: profiles.map(({ uuid, name }) => ({ uuid, name, from: Date.now(), to: Math.random() > 0.5 ? String(Date.now() + 60 * 1000) : 'UNLIMITED', access_points: [] })) ,
  banned: false,
  code: '222222222222',
  company: 'Yandex',
  comment: '',
  image_hash: '',
  status: 'ACTIVE:OUTER',
  car_number: '123456',
  pin: '',
  biometry: {},
  cards: [],
}

describe('visitors', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing redis before testing: ${err}`)) }
        else { resolve() }
      })
    })

    const promises = testIdentifiers.map(code => new Promise((resolve, reject) => {
      db.hmset(`card:${code}`, code, err => {
        if (err) { reject(new Error(`Error adding identifier ${code} to db: ${err}`)) }
        else { resolve() }
      })
    }))

    const profilesPromises = profiles.map(profile => new Promise((resolve, reject) => {
      db.hmset(`access_profile:${profile.uuid}`, profile, err => {
        if (err) { reject(new Error(`Error adding profile ${profile.uuid} to db: ${err}`)) }
        else { resolve() }
      })
    }))

    promises.push(...profilesPromises)

    await Promise.all(promises)
  })

  after(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing redis after testing: ${err}`) }
      db.quit()
      done()
    })
  })

  it('should add new visitors on /api/v1/visitors POST', done => {
    chai.request(server).post('/api/v1/visitors').send(testVisitor2).end((err, res) => {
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

  it('should add new visitors on /api/v1/visitors POST', done => {
    chai.request(server).post('/api/v1/visitors').send(testVisitor1).end((err, res) => {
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


  it('should get visitors on /api/v1/visitors/<uuid> GET', done => {
    chai.request(server).get(`/api/v1/visitors/${testVisitor2.uuid}`).end((err, res) => {

      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('code')
      res.body.code.should.equal('222222222222')
      res.body.should.deep.equalInAnyOrder(testVisitor2)
      done()
    })
  })

  it('should search for visitors by surname on /api/v1/visitors/multisearch GET with appropriate search query', done => {
    chai.request(server).get(`/api/v1/visitors/multisearch`).query({ surname: 'Ива', page_size: 10 }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(2)
      res.body.should.have.property('visitors')
      res.body.visitors.should.be.a('array')
      res.body.visitors.length.should.equal(2)
      res.body.visitors[0].code.should.be.equal('222222222222')
      res.body.visitors[1].code.should.be.equal('111111')
      done()
    })
  })


  it('should multisearch for visitors by surname /api/v1/visitors/multisearch', done => {
    chai.request(server)
    .get('/api/v1/visitors/multisearch')
    .query({ surname: 'Ива', page_size: 10 })
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

  it('should sorted multisearch for visitors by surname /api/v1/visitors/multisearch', done => {
    chai.request(server)
    .get('/api/v1/visitors/multisearch')
    .query({ surname: 'Ива', page_size: 10, direction: 'ASC', column_name: 'company'})
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

  it('should sorted multisearch for visitors by surname /api/v1/visitors/multisearch', done => {
    chai.request(server)
    .get('/api/v1/visitors/multisearch')
    .query({ surname: 'Сидо', page_size: 10, direction: 'DESC'})
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

  it('should get sorted visitors on /api/v1/visitors/<uuid> GET', done => {
    chai.request(server).get('/api/v1/visitors/sort')
    .query({  page: 1, page_size: 10, direction: 'ASC', column_name: 'first_access'})
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      done()
    })
  })

  it('should get sorted visitors on /api/v1/staff/<uuid> GET', done => {
    chai.request(server).get('/api/v1/visitors/sort')
    .query({  page: 1, page_size: 10, direction: 'DESC', column_name: 'last_access'})
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      done()
    })
  })
})
