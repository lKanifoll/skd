process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const fs = require('fs')
const yaml = require('js-yaml')
const { v1: genUuid } = require('uuid')
const deepEqualInAnyOrder = require('deep-equal-in-any-order')

chai.use(chaiHttp)
chai.use(deepEqualInAnyOrder)
const should = chai.should()

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.STAFF')
db.on('error', err => log.critical(`Redis error: ${err}`))

const testCards = [
  { code: '111111', privilege: 1, user_uuid: '', comment: 'test_card' },
  { code: '222222', privilege: 1, user_uuid: '', comment: 'test_card' },
  { code: '333333', privilege: 1, user_uuid: '', comment: 'test_card' },
  { code: '999999', privilege: 1, user_uuid: '', comment: 'test_card' }
]

const testEmployee = {
  uuid: genUuid(),
  name: 'Петр',
  second_name: 'Семенович',
  surname: 'Сидоров',
  banned: true,
  position: 'Инженер',
  access_profiles: [{uuid: genUuid(), from: Date.now(), to: 'UNLIMITED' }],
  access_point: '',
  cards: ['111111', '222222', '333333'],
  image_hash: '',
  car_number: '123456',
  biometry: {}
}

const testBiometry = {
  uuid: genUuid(),
  serial: '1111',
  name: 'First',
  controller: genUuid(),
  ip: '198.100.255.255',
  type: 'fingers',
  identification_method: 'bio',
  subdevice: ''
}

const testGetBiometry = {
  user_uuid: testEmployee.uuid,
  biometry_uuid: testBiometry.uuid
}

const testEmployee2 = {
  uuid: genUuid(),
  name: 'Семён',
  second_name: 'Семенович',
  surname: 'Сидоров',
  banned: false,
  position: 'Бухгалтер',
  access_profiles: [{uuid: genUuid(), from: Date.now(), to: 'UNLIMITED' }],
  access_point: '',
  cards: [],
  image_hash: '',
  car_number: '123456',
  biometry: {}
}

const modifiedEmployee = {
  uuid: testEmployee.uuid,
  name: 'Петр_modified',
  banned: false,
  second_name: 'Семенович_modified',
  surname: 'Сидоров_modified',
  position: 'Инженер',
  access_profiles: [{uuid: genUuid(), from: Date.now(), to: 'UNLIMITED' }],
  access_point: testEmployee.access_point,
  cards: ['111111', '999999'],
  image_hash: '',
  biometry: {}
}

const profiles = []
for (let i = 0; i < 100; i++) {
  profiles.push({ uuid: genUuid(), name: `Профиль ${i}`, rev_id: 0 })
}

const employeeWithMultiProfiles = {
  uuid: genUuid(),
  name: 'Петр',
  banned: false,
  second_name: 'Семенович',
  surname: 'Петров',
  position: 'Инженер',
  access_profiles: profiles.map(({ uuid, name }) => ({ uuid, name, from: Date.now(), to: Math.random() > 0.5 ? String(Date.now() + 60 * 1000) : 'UNLIMITED', access_points: [] })) ,
  access_point: testEmployee.access_point,
  cards: [],
  image_hash: '',
  biometry: {},
  pin: ''
}

describe('staff', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing redis before testing: ${err}`)) }
        else { resolve() }
      })
    })

    const promises = testCards.map(card => new Promise((resolve, reject) => {
      db.hmset(`card:${card.code}`, card, err => {
        if (err) { reject(new Error(`Error adding card ${card.code} to db: ${err}`)) }
        else { resolve() }
      })
    }))

    await new Promise((resolve, reject) => {
      db.hmset(`biometry:${testBiometry.uuid}`, testBiometry, err => {
        if (err) { reject(new Error(`Error adding biometry ${testBiometry.uuid} to db: ${err}`)) }
        else { resolve() }
      })
    })

    const profilesPromises = profiles.map(profile => new Promise((resolve, reject) => {
      db.hmset(`access_profile:${profile.uuid}`, profile, err => {
        if (err) { reject(new Error(`Error adding profile ${profile.uuid} to db: ${err}`)) }
        else { resolve() }
      })
    }))

    promises.push(...profilesPromises)

    await Promise.all(promises)

    // Get dynamic staff parameters
    const props = yaml.safeLoad(fs.readFileSync(path.join(__dirname, '../swagger/definitions/staff.yaml'), 'utf-8')).staff.properties
    Object.keys(testEmployee).forEach(key => {
      delete props[key]
    })
    Object.keys(props).forEach(key => {
      const prop = props[key]
      if (prop.type === 'integer') {
        testEmployee[key] = 123
        testEmployee2[key] = 123
        modifiedEmployee[key] = 321
      }
    })
    testEmployee.pin = '1233'
    testEmployee2.pin = '4321'
    modifiedEmployee.pin = '********'
  })

  after(done => {
    db.flushdb(err => {
      if (err) { log.error(`Error flushing redis after testing: ${err}`) }
      db.quit()
      done()
    })
  })

  it('should return 400 error on /api/v1/staff POST with employee that has non-existent cards', done => {
    testEmployee.cards.push('555555')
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

  it('should add new biometry to staff on /api/v1/staff/biometry POST', done => {
    chai.request(server).post('/api/v1/staff/biometry').send(testGetBiometry).end((err, res) => {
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

  it('should add new employee on /api/v1/staff POST', done => {
    //testEmployee2.access_profile.toUpperCase()
    chai.request(server).post('/api/v1/staff').send(testEmployee2).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      //testEmployee2.access_profile.toLowerCase()
      done()
    })
  })

  // TODO: тесты биометрии временно заглушены из за изменения принципа работы с биометрическими считками
  /*it('should add biometry card code on /api/v1/staff/<user_uuid>/biometry_card/<card_code> POST', done => {
    chai.request(server).post(`/api/v1/staff/${testEmployee.uuid}/biometry_card/${testEmployee.cards[0]}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })*/

  it('should get employee on /api/v1/staff/<uuid> GET', done => {
    chai.request(server).get(`/api/v1/staff/${testEmployee.uuid}`).end((err, res) => {

      // Возвращаем uuid привязанных точек и имя профиля чтобы не делать лишних запросов
      testEmployee.access_profiles = testEmployee.access_profiles.map((profile) => ({...profile, name: null, access_points: []}) )
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('cards')
      res.body.should.have.property('access_profiles')
      res.body.cards.should.have.members(testEmployee.cards)
      res.body.cards = testEmployee.cards
      res.body.should.deep.equal(testEmployee)
      done()
    })
  })

  it('should get biometry statuses on /api/v1/staff/biometry/status GET', done => {
    chai.request(server).get(`/api/v1/staff/biometry/status`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('readers_in_use')
      done()
    })
  })

  it('should get biometry statuses on /api/v1/staff/<user_uuid>/last_access GET', done => {
    chai.request(server).get(`/api/v1/staff/${testEmployee.uuid}/last_access`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

  it('should search for staff by surname on /api/v1/staff/search GET with appropriate search query', done => {
    chai.request(server).get(`/api/v1/staff/search`).query({ surname: 'Сидо', page_size: 10 }).end((err, res) => {

      // Возвращаем uuid привязанных точек и имя профиля чтобы не делать лишних запросов
      testEmployee.access_profiles = testEmployee.access_profiles.map((profile) => ({...profile, name: null, access_points: []}) )
      testEmployee2.access_profiles = testEmployee2.access_profiles.map((profile) => ({...profile, name: null, access_points: []}) )
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(2)
      res.body.should.have.property('staff')
      res.body.staff.should.be.a('array')
      res.body.staff.length.should.equal(2)
      res.body.staff[0].cards.sort()
      res.body.staff[0].should.deep.equal(testEmployee)
      res.body.staff[1].cards.sort()
      res.body.staff[1].should.deep.equal(testEmployee2)
      done()
    })
  })

  it('should search for staff by surname and filter on /api/v1/staff/search GET with appropriate search query', done => {
    chai.request(server).get(`/api/v1/staff/search`).query({
      surname: 'Сидо',
      page_size: 10,
      filter: { staff_property_name: 'position', staff_property_value: 'Бухгалтер' }
    }).end((err, res) => {
      testEmployee2.access_profiles = testEmployee2.access_profiles.map((profile) => ({...profile, name: null, access_points: []}) )

      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(1)
      res.body.should.have.property('staff')
      res.body.staff.should.be.a('array')
      res.body.staff.length.should.equal(1)
      res.body.staff[0].should.deep.equal(testEmployee2)
      done()
    })
  })

  it('should search for staff by surname and name on /api/v1/staff/search GET with appropriate search query', done => {
    chai.request(server).get(`/api/v1/staff/search`).query({ surname: 'Сидо', name: 'Пет', page_size: 10 }).end((err, res) => {
      testEmployee.access_profiles = testEmployee.access_profiles.map((profile) => ({...profile, name: null, access_points: []}) )

      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(1)
      res.body.should.have.property('staff')
      res.body.staff.should.be.a('array')
      res.body.staff.length.should.equal(1)
      res.body.staff[0].cards.sort()
      res.body.staff[0].should.deep.equal(testEmployee)
      done()
    })
  })

  it('should return 400 error on /api/v1/staff/<uuid> PUT with employee that has non-existent card(s)', done => {
    modifiedEmployee.cards.push('555555')
    chai.request(server).put(`/api/v1/staff/${testEmployee.uuid}`).send(modifiedEmployee).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(400)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)

      modifiedEmployee.cards.pop('555555')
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

  it('should modify employee on /api/v1/staff/ban/<uuid> PUT', done => {
    chai.request(server).put(`/api/v1/staff/ban/${testEmployee.uuid}`).end((err, res) => {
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

  it('should modify employee on /api/v1/staff/banned GET after ban', done => {
    chai.request(server).get(`/api/v1/staff/banned`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.have.property('banned')
      res.body[0].banned.should.equal(true)
      done()
    })
  })

  it('should modify employee on /api/v1/staff/unban/<uuid> PUT', done => {
    chai.request(server).put(`/api/v1/staff/unban/${testEmployee.uuid}`).end((err, res) => {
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

  it('should modify employee on /api/v1/staff/banned GET after unban', done => {
    chai.request(server).get(`/api/v1/staff/banned`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(0)
      done()
    })
  })

  it('should get employee on /api/v1/staff GET', done => {
    chai.request(server).get('/api/v1/staff').query({ page: 1, page_size: 1 }).end((err, res) => {
      modifiedEmployee.access_profiles = modifiedEmployee.access_profiles.map((profile) => ({...profile, name: null, access_points: []}) )
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body[0].should.have.property('cards')
      res.body[0].cards.should.have.members(modifiedEmployee.cards)
      res.body[0].cards = modifiedEmployee.cards
      res.body[0].should.deep.equal(modifiedEmployee)
      done()
    })
  })

  it('should get staff count on /api/v1/staff/count GET', done => {
    chai.request(server).get('/api/v1/staff/count').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(2)
      done()
    })
  })

  /*it('should delete biometry card on /api/v1/staff/<user_uuid>/biometry_card DELETE', done => {
    chai.request(server).delete(`/api/v1/staff/${testEmployee.uuid}/biometry_card`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })*/

  /*it('should delete biometry on /api/v1/staff/<user_uuid>/biometry/<biometry_model> DELETE', done => {
    chai.request(server).delete(`/api/v1/staff/${testEmployee.uuid}/biometry/BioSmart 5M`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })*/

  /*it('should delete biometry on /api/v1/staff/<user_uuid>/biometry DELETE', done => {
    chai.request(server).delete(`/api/v1/staff/${testEmployee.uuid}/biometry`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })*/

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

  it('should multisearch for staff by surname /api/v1/staff/multisearch', done => {
    chai.request(server)
    .get('/api/v1/staff/multisearch')
    .query({ surname: 'Сидо', page_size: 10 })
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

  it('should sorted multisearch for staff by surname /api/v1/staff/multisearch', done => {
    chai.request(server)
    .get('/api/v1/staff/multisearch')
    .query({ surname: 'Сидо', page_size: 10, direction: 'ASC'})
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      done()
    })
  })

  it('should sorted multisearch for staff by surname /api/v1/staff/multisearch', done => {
    chai.request(server)
    .get('/api/v1/staff/multisearch')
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

  it('should get sorted employee on /api/v1/staff/<uuid> GET', done => {
    chai.request(server).get('/api/v1/staff/sort')
    .query({  page: 1, page_size: 10, direction: 'ASC'})
    .end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      done()
    })
  })

  it('should add new employee with multiple profiles on /api/v1/staff POST', done => {
    chai.request(server).post('/api/v1/staff').send(employeeWithMultiProfiles).end((err, res) => {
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
    chai.request(server).get(`/api/v1/staff/${employeeWithMultiProfiles.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('access_profiles')
      res.body.should.deep.equalInAnyOrder(employeeWithMultiProfiles)
      done()
    })
  })

  it('should modify employee on /api/v1/staff/<uuid> GET', done => {
    // Remove 2 profiles
    employeeWithMultiProfiles.access_profiles.pop()
    employeeWithMultiProfiles.access_profiles.shift()
    chai.request(server).put(`/api/v1/staff/${employeeWithMultiProfiles.uuid}`).send(employeeWithMultiProfiles).end((err, res) => {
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

  it('should get employee on /api/v1/staff/<uuid> GET', done => {
    chai.request(server).get(`/api/v1/staff/${employeeWithMultiProfiles.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('access_profiles')
      res.body.should.deep.equalInAnyOrder(employeeWithMultiProfiles)
      done()
    })
  })
})
