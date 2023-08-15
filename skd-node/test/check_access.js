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
const luxon = require('luxon')
const AccessPointModel = require("../nosql/access-point");

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.CHECK_ACCESS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

// Setup calendars
const genCalendars = (startYear, schedule) => {
  for (let i = 0; i < 3; ++i) {
    let date = luxon.DateTime.local(startYear + i)
    const currentYear = date.year
    schedule.calendars.push({ year: currentYear, calendar: {} })
    while (date.year === currentYear) {
      if (date.weekday === 6 || date.weekday === 7) {
        schedule.calendars[i].calendar[`${date.day}.${date.month}`] = '0'
      } else {
        schedule.calendars[i].calendar[`${date.day}.${date.month}`] = '1'
      }
      date = date.plus({ days: 1 })
    }
  }
}

const testSinglePoint = {
  uuid: genUuid(),
  name: 'Кабинет 1',
  type: 'single',
  privilege: 1,
  state: 'NORMAL',
  terra: '1 этаж',
  remote_button: '',
  reader: ``,
  button: ``,
  lock: ``,
  open_sensor: ``,
  identification_method: 'card'
}

const testLiftPoint = {
  uuid: genUuid(),
  name: 'Кабинет 1',
  type: 'single',
  privilege: 1,
  state: 'NORMAL',
  terra: '1 этаж',
  remote_button: '',
  reader: ``,
  button: ``,
  lock: ``,
  open_sensor: ``,
  identification_method: 'card'
}

const testDoublePoint = {
  uuid: genUuid(),
  name: 'Дверь в туалет',
  type: 'double',
  privilege: 1,
  state: 'NORMAL',
  remote_button: '',
  side_a_reader: ``,
  side_b_reader: ``,
  side_a_terra: '1 этаж',
  side_b_terra: 'Туалет',
  side_a_apb: true,
  side_b_apb: false,
  lock: ``,
  open_sensor: '',
  side_a_identification_method: 'card',
  side_b_identification_method: 'card_and_pin'
}

const testTurnstilePoint = {
  uuid: genUuid(),
  name: 'Проходная',
  type: 'turnstile',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: '',
  side_b_reader: '',
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: '',
  side_b_lock: '',
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_a_remote_button: '',
  side_b_remote_button: '',
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card'
}

const testMantrapPoint = {
  uuid: genUuid(),
  name: 'Проходная',
  type: 'mantrap',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: '',
  side_b_reader: '',
  side_inner_reader: ``,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: ``,
  side_b_lock: ``,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_inner_open_sensor: '',
  side_b_card_box_reader: ``,
  side_b_card_box_lock: ``,
  side_b_card_box_sensor: ``,
  card_box_type: 'returning',
  side_a_remote_button: ``,
  side_b_remote_button: ``,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  side_inner_identification_method: 'card_or_pin'
}

const testBoxPoint = {
  uuid: genUuid(),
  name: 'Проходная',
  type: 'turnstile_with_card_box',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: ``,
  side_b_reader: ``,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: ``,
  side_b_lock: ``,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_b_card_box_reader: ``,
  side_b_card_box_lock: ``,
  side_b_card_box_sensor: ``,
  card_box_type: 'returning',
  side_a_remote_button: ``,
  side_b_remote_button: ``,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card'
}

const testBarrierPoint = {
  uuid: genUuid(),
  name: 'Шлагбаум',
  type: 'barrier',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: 'Двор',
  side_a_reader: ``,
  side_b_reader: ``,
  side_a_apb: true,
  side_b_apb: false,
  up_lock: ``,
  down_lock: ``,
  side_a_sensor: ``,
  side_b_sensor: ``,
  remote_button: ``,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  side_a_lpr: genUuid(),
  side_b_lpr: genUuid()
}

const pointsMap = {
  'single' : testSinglePoint,
  'lift' : testLiftPoint,
  'double' : testDoublePoint,
  'turnstile' : testTurnstilePoint,
  'turnstile_with_card_box' : testBoxPoint,
  'barrier' : testBarrierPoint,
  'mantrap' : testMantrapPoint
}

const testSchedule = {
  uuid: genUuid(),
  name: 'test_schedule',
  calendars: [],
  access_intervals: {
    '0': [{ from: '0:00', to: '23.59' }],
    '1': [{ from: '0:00', to: '23.59' }],
    '2': [{ from: '0:00', to: '23.59' }],
    '3': [{ from: '0:00', to: '23.59' }]
  }
}
genCalendars(luxon.DateTime.local().year, testSchedule)

const testAccessProfile = {
  uuid: genUuid(),
  name: 'Test profile',
  access_points: Object.values(pointsMap).map(point => Object.fromEntries([
    ['uuid', point.uuid],
    ['schedule_uuid', testSchedule.uuid]
  ]))
}

const testEmployee0 = {
  uuid: genUuid(),
  name: 'Петр',
  second_name: 'Семенович',
  surname: 'Сидоров',
  banned: false,
  position: 'Инженер',
  access_profile: testAccessProfile.uuid,
  access_point: '',
  cards: [],
  image_hash: '',
  car_number: '123456',
  pin: ''
}

const testEmployee1 = {
  uuid: genUuid(),
  name: 'Семён',
  second_name: 'Семенович',
  surname: 'Сидоров',
  banned: false,
  position: 'Бухгалтер',
  access_profile: '',
  access_point: '',
  cards: [],
  image_hash: '',
  car_number: '123456',
  pin: ''
}

const testEmployees = [testEmployee0, testEmployee1, ...Object.values(pointsMap).map(point => {
  return {
    uuid: genUuid(),
    name: point.name,
    second_name: point.name,
    surname: point.name,
    banned: false,
    position: '',
    access_profile: '',
    access_point: point.uuid,
    cards: [],
    image_hash: '',
    car_number: '123456',
    pin: ''
  }
})]

const currentDate = new Date()
const testTmpAccess = {
  uuid: genUuid(),
  user_uuid: testEmployee1.uuid,
  interval_from: '0:00',
  interval_to: '23:59',
  date: `${currentDate.getDate()}.${currentDate.getMonth() + 1}.${currentDate.getFullYear()}`,
  access_points: Object.values(pointsMap).map(point => point.uuid)
}

const sendData = []

describe('check_access', async () => {
  before(done => {
    db.flushdb(async err => {
      if (err) {
        throw new Error(`Error flushing redis before testing: ${err}`)
      }
      await AccessPointModel.createDefault()
      for (const [pointName, pointParams] of Object.entries(pointsMap)) { // add points
        await chai.request(server).post(`/api/v1/access_points/${pointName}`).send(pointParams)
      }

      await chai.request(server).post('/api/v1/schedules').send(testSchedule) // add schedules
      await chai.request(server).post('/api/v1/access_profiles').send(testAccessProfile) // add access profiles

      await chai.request(server).post('/api/v1/tmp_access').send(testTmpAccess) // add tmp access profiles

      for (const employee of testEmployees) { // add staff
        await chai.request(server).post('/api/v1/staff').send(employee)
      }

      for (const employee of testEmployees) {
        for (const pointParams of Object.values(pointsMap)) {
          sendData.push({
            event_uuid: genUuid(),
            user_uuid: employee.uuid,
            access_point_uuid: pointParams.uuid,
            from_side: 'a',
            privilege: 1
          })
        }
      }

      done()
    })
  })

  after(done => {
    db.flushdb(() => done())
  })

  function test(iterator) {
    it(`should check access on /api/v1/check_access employees in access points POST ${iterator}`, done => {
      chai.request(server).post('/api/v1/check_access').send(sendData[iterator]).end((err, res) => {
        should.not.exist(err)
        should.exist(res)
        res.should.have.status(200)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)
        res.body.should.have.property('message')
        res.body.message.should.equal('OK')
        res.body.should.have.property('access')
        res.body.access.should.equal(true)
        res.body.should.have.property('reason')
        res.body.reason.should.equal('ACCESS POINT')
        done()
      })
    })
  }

  for (let i=0; i<testEmployees.length*Object.keys(pointsMap).length; i++) {
    test(i)
  }
})
