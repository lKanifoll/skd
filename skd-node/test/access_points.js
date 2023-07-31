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
const fs = require('fs')
const AccessPointModel = require("../nosql/access-point");

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.ACCESS_POINTS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testDevice1 = {
  name: 'test device 1',
  uuid: genUuid(),
  controller: config.serial,
  address: '0x12',
  subdevices: [{
    name: 'reader 0x1',
    address: '0x1',
    type: 'reader',
    access_point: '',

  }, {
    name: 'reader 0x2',
    address: '0x2',
    type: 'reader',
    access_point: ''
  }, {
    name: 'lock 0x3',
    address: '0x3',
    type: 'lock',
    access_point: ''
  }, {
    name: 'button 0x4',
    address: '0x4',
    type: 'input',
    access_point: ''
  }, {
    name: 'open sensor 0x5',
    address: '0x5',
    type: 'input',
    access_point: ''
  }, {
    name: 'reader 0x6',
    address: '0x6',
    type: 'reader',
    access_point: '',
  }, {
    name: 'internal sensor 0x7',
    address: '0x7',
    type: 'input',
    access_point: ''
  }]
}

const testDevice2 = {
  uuid: genUuid(),
  name: 'test device 2',
  controller: config.serial,
  address: '0x21',
  subdevices: [
    {
      name: 'reader 0x1',
      address: '0x1',
      type: 'reader',
      access_point: ''
    },
    {
      name: 'lock 0x2',
      address: '0x2',
      type: 'lock',
      access_point: ''
    },
    {
      name: 'button 0x3',
      address: '0x4',
      type: 'input',
      access_point: ''
    },
    {
      name: 'open sensor 0x4',
      address: '0x4',
      type: 'input',
      access_point: ''
    },
    {
      name: 'lock 0x5',
      address: '0x5',
      type: 'lock',
      access_point: ''
    },
    {
      name: 'open sensor 0x6',
      address: '0x6',
      type: 'input',
      access_point: ''
    },
 ]
}

const testDoublePoint = {
  uuid: genUuid(),
  name: 'Дверь в туалет',
  type: 'double',
  privilege: 1,
  state: 'NORMAL',
  remote_button: '',
  side_a_reader: `${testDevice1.uuid.toUpperCase()}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_a_terra: '1 этаж',
  side_b_terra: 'Туалет',
  side_a_apb: true,
  side_b_apb: false,
  lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  open_sensor: '',
  side_a_identification_method: 'card',
  side_b_identification_method: 'card_and_pin',
  controller: config.serial
}

const updateDoublePoint = {
  uuid: testDoublePoint.uuid,
  name: 'Дверь из проходной в офис',
  type: 'double',
  privilege: 2,
  state: 'NORMAL',
  remote_button: '',
  side_a_reader: testDoublePoint.side_b_reader,
  side_b_reader: testDoublePoint.side_a_reader,
  side_a_terra: 'Офис',
  side_b_terra: 'Проходная',
  side_a_apb: false,
  side_b_apb: true,
  lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  open_sensor: `${testDevice2.uuid}:${testDevice2.subdevices[3].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  controller: config.serial
}

const testSinglePoint = {
  uuid: genUuid(),
  name: 'Кабинет 1',
  type: 'single',
  privilege: 1,
  state: 'NORMAL',
  terra: '1 этаж',
  remote_button: '',
  reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  button: `${testDevice1.uuid}:${testDevice1.subdevices[1].address}`,
  lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  open_sensor: `${testDevice1.uuid}:${testDevice1.subdevices[4].address}`,
  identification_method: 'card',
  controller: config.serial
}

const updateSinglePoint = {
  uuid: testSinglePoint.uuid,
  name: 'Кабинет 2',
  type: 'single',
  privilege: 2,
  state: 'NORMAL',
  terra: '1 этаж',
  remote_button: '',
  reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  button: `${testDevice1.uuid}:${testDevice1.subdevices[1].address}`,
  lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  open_sensor: '',
  identification_method: 'card_and_pin',
  controller: config.serial
}

const testTurnstilePoint = {
  uuid: genUuid(),
  name: 'Проходная',
  type: 'turnstile',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: `${testDevice1.uuid}:${testDevice1.subdevices[2].address}`,
  side_b_lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_a_remote_button: `${testDevice1.uuid}:${testDevice1.subdevices[3].address}`,
  side_b_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[2].address}`,
  inside_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[5].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  controller: config.serial
}

const updateTurnstilePoint = {
  uuid: testTurnstilePoint.uuid,
  name: 'Проходная',
  type: 'turnstile',
  privilege: 2,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_a_apb: true,
  side_b_apb: true,
  side_a_lock: `${testDevice1.uuid}:${testDevice1.subdevices[2].address}`,
  side_b_lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_a_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[2].address}`,
  side_b_remote_button: `${testDevice1.uuid}:${testDevice1.subdevices[3].address}`,
  inside_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[5].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card_and_pin',
  controller: config.serial
}

const testMantrapPoint = {
  uuid: genUuid(),
  name: 'Проходная',
  type: 'mantrap',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_inner_reader: `${testDevice1.uuid}:${testDevice1.subdevices[5].address}`,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: `${testDevice1.uuid}:${testDevice1.subdevices[2].address}`,
  side_b_lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_inner_open_sensor: '',
  side_b_card_box_reader: `${testDevice1.uuid}:${testDevice1.subdevices[1].address}`,
  side_b_card_box_lock: `${testDevice2.uuid}:${testDevice2.subdevices[4].address}`,
  side_b_card_box_sensor: `${testDevice2.uuid}:${testDevice2.subdevices[3].address}`,
  card_box_type: 'returning',
  side_a_remote_button: `${testDevice1.uuid}:${testDevice1.subdevices[3].address}`,
  side_b_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[2].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  side_inner_identification_method: 'card_or_pin',
  access_confirmed_relay: '',
  controller: config.serial
}

const updateMantrapPoint = {
  uuid: testMantrapPoint.uuid,
  name: 'Проходная',
  type: 'mantrap',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_inner_reader: `${testDevice1.uuid}:${testDevice1.subdevices[5].address}`,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: `${testDevice2.uuid}:${testDevice2.subdevices[4].address}`,
  side_b_lock: `${testDevice1.uuid}:${testDevice1.subdevices[2].address}`,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_inner_open_sensor: '',
  side_b_card_box_reader: `${testDevice1.uuid}:${testDevice1.subdevices[1].address}`,
  side_b_card_box_lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  side_b_card_box_sensor: '',
  card_box_type: 'taking',
  side_a_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[2].address}`,
  side_b_remote_button: `${testDevice1.uuid}:${testDevice1.subdevices[3].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card_and_pin',
  side_inner_identification_method: 'card_or_pin',
  access_confirmed_relay: '',
  controller: config.serial
}

const testBoxPoint = {
  uuid: genUuid(),
  name: 'Проходная',
  type: 'turnstile_with_card_box',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: `${testDevice1.uuid}:${testDevice1.subdevices[2].address}`,
  side_b_lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_b_card_box_reader: `${testDevice1.uuid}:${testDevice1.subdevices[1].address}`,
  side_b_card_box_lock: `${testDevice2.uuid}:${testDevice2.subdevices[4].address}`,
  side_b_card_box_sensor: `${testDevice2.uuid}:${testDevice2.subdevices[3].address}`,
  card_box_type: 'returning',
  side_a_remote_button: `${testDevice1.uuid}:${testDevice1.subdevices[3].address}`,
  side_b_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[2].address}`,
  inside_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[5].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  controller: config.serial
}

const updateBoxPoint = {
  uuid: testBoxPoint.uuid,
  name: 'Проходная',
  type: 'turnstile_with_card_box',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: '1 этаж',
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_a_apb: true,
  side_b_apb: false,
  side_a_lock: `${testDevice2.uuid}:${testDevice2.subdevices[4].address}`,
  side_b_lock: `${testDevice1.uuid}:${testDevice1.subdevices[2].address}`,
  side_a_open_sensor: '',
  side_b_open_sensor: '',
  side_b_card_box_reader: `${testDevice1.uuid}:${testDevice1.subdevices[1].address}`,
  side_b_card_box_lock: `${testDevice2.uuid}:${testDevice2.subdevices[1].address}`,
  side_b_card_box_sensor: '',
  card_box_type: 'taking',
  side_a_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[2].address}`,
  side_b_remote_button: `${testDevice1.uuid}:${testDevice1.subdevices[3].address}`,
  inside_remote_button: `${testDevice2.uuid}:${testDevice2.subdevices[5].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card_and_pin',
  controller: config.serial
}

const testDevice3 = {
  uuid: genUuid(),
  name: 'test device 3',
  controller: config.serial,
  address: '0x25',
  subdevices: [
    {
      name: 'reader 0x1',
      address: '0x1',
      type: 'reader',
      access_point: ''
    }, {
      name: 'reader 0x1',
      address: '0x2',
      type: 'reader',
      access_point: ''
    }, {
      name: 'lock 0x2',
      address: '0x3',
      type: 'lock',
      access_point: ''
    }, {
      name: 'lock 0x2',
      address: '0x4',
      type: 'lock',
      access_point: ''
    }, {
      name: 'button 0x3',
      address: '0x5',
      type: 'input',
      access_point: ''
    }, {
      name: 'button 0x3',
      address: '0x6',
      type: 'input',
      access_point: ''
    }, {
      name: 'open sensor 0x4',
      address: '0x7',
      type: 'input',
      access_point: ''
    }, {
      name: 'open sensor 0x4',
      address: '0x8',
      type: 'input',
      access_point: ''
    }
 ]
}

const testBarrierPoint = {
  uuid: genUuid(),
  name: 'Шлагбаум',
  type: 'barrier',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: 'Двор',
  side_a_reader: `${testDevice3.uuid}:${testDevice3.subdevices[0].address}`,
  side_b_reader: `${testDevice3.uuid}:${testDevice3.subdevices[1].address}`,
  side_a_apb: true,
  side_b_apb: false,
  up_lock: `${testDevice3.uuid}:${testDevice3.subdevices[2].address}`,
  down_lock: `${testDevice3.uuid}:${testDevice3.subdevices[3].address}`,
  side_a_sensor: `${testDevice3.uuid}:${testDevice3.subdevices[6].address}`,
  side_b_sensor: `${testDevice3.uuid}:${testDevice3.subdevices[7].address}`,
  remote_button: `${testDevice3.uuid}:${testDevice3.subdevices[4].address}`,
  inside_remote_button:`${testDevice3.uuid}:${testDevice3.subdevices[5].address}`,
  deny_remote_button:`${testDevice3.uuid}:${testDevice3.subdevices[6].address}`,
  open_sensor:`${testDevice3.uuid}:${testDevice3.subdevices[7].address}`,
  side_a_identification_method: 'card_or_pin',
  side_b_identification_method: 'card',
  side_a_lpr: genUuid(),
  side_b_lpr: genUuid(),
  controller: config.serial
}

const updateBarrierPoint = {
  uuid: testBarrierPoint.uuid,
  name: 'Шлагбаум',
  type: 'barrier',
  privilege: 1,
  state: 'NORMAL',
  side_a_terra: 'Улица',
  side_b_terra: 'Двор',
  side_a_reader: `${testDevice3.uuid}:${testDevice3.subdevices[0].address}`,
  side_b_reader: `${testDevice3.uuid}:${testDevice3.subdevices[1].address}`,
  side_a_apb: true,
  side_b_apb: false,
  up_lock: `${testDevice3.uuid}:${testDevice3.subdevices[2].address}`,
  down_lock: `${testDevice3.uuid}:${testDevice3.subdevices[3].address}`,
  side_a_sensor: `${testDevice3.uuid}:${testDevice3.subdevices[6].address}`,
  side_b_sensor: `${testDevice3.uuid}:${testDevice3.subdevices[7].address}`,
  remote_button: '',
  inside_remote_button:'',
  deny_remote_button:'',
  open_sensor:'',
  side_a_identification_method: 'card',
  side_b_identification_method: 'card',
  side_a_lpr: genUuid(),
  side_b_lpr: genUuid(),
  controller: config.serial
}

function writeDevice(device) {
  return new Promise((resolve, reject) => {
    const script = fs.readFileSync(path.join(__dirname, '../lua/device/create.lua'), 'utf-8')
    db.eval(script, 2, device.uuid, config.serial, JSON.stringify(device), (err, res) => {
      if (err) { reject(new Error(`Error creating device ${device.uuid}: ${err}`)); return }
      if (res) {
        resolve()
      } else {
        reject(new Error(`Device ${device.uuid} already exists`))
      }
    })
  })
}

function deleteDevice(device) {
  return new Promise((resolve, reject) => {
    const script = fs.readFileSync(path.join(__dirname, '../lua/device/delete.lua'), 'utf-8')
    db.eval(script, 2, device.uuid, config.serial, err => {
      if (err) { reject (new Error(`Error deleting device ${device.uuid}: ${err}`)); return }
      resolve()
    })
  })
}

describe('access_points', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing redis before testing: ${err}`)) }
        else { resolve() }
      })
    })

    const promises = [writeDevice(testDevice1), writeDevice(testDevice2), writeDevice(testDevice3), AccessPointModel.createDefault()]
    return Promise.all(promises)
  })

  after(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing redis after testing: ${err}`)) }
        else { resolve() }
      })
    })

    await Promise.all([deleteDevice(testDevice1), deleteDevice(testDevice2), deleteDevice(testDevice3)])
    db.quit()
  })

  // --------------------------- DOUBLE ACCESS POINT ---------------------------

  it('should add new double access point on /api/v1/access_points/double POST', done => {
    testDoublePoint.uuid = testDoublePoint.uuid.toUpperCase()
    chai.request(server).post('/api/v1/access_points/double').send(testDoublePoint).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)

      testDoublePoint.uuid = testDoublePoint.uuid.toLowerCase()
      testDoublePoint.side_a_reader = testDoublePoint.side_a_reader.toLowerCase()
      done()
    })
  })

  it('should get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testDoublePoint)
      done()
    })
  })

  it('should modify double access point on /api/v1/access_points/double/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/double/${testDoublePoint.uuid}`).send(updateDoublePoint).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)

      updateDoublePoint.side_b_reader = updateDoublePoint.side_b_reader.toLowerCase()
      done()
    })
  })

  it('should get access point on /api/v1/access_points/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/access_points/${updateDoublePoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateDoublePoint)
      done()
    })
  })

  it('should delete double access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testDoublePoint.uuid}`).end((err, res) => {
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


  // --------------------------- SINGLE ACCESS POINT ---------------------------

  it('should add new single access point on /api/v1/access_points/single POST', done => {
    chai.request(server).post('/api/v1/access_points/single').send(testSinglePoint).end((err, res) => {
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

  it('should get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testSinglePoint)
      done()
    })
  })

  it('should modify single access point on /api/v1/access_points/single/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/single/${testSinglePoint.uuid}`).send(updateSinglePoint).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateSinglePoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateSinglePoint)
      done()
    })
  })

  it('should delete single access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testSinglePoint.uuid}`).end((err, res) => {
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


  // --------------------------- TURNSTILE ACCESS POINT ---------------------------

  it('should add new turnstile access point on /api/v1/access_points/turnstile POST', done => {
    chai.request(server).post('/api/v1/access_points/turnstile').send(testTurnstilePoint).end((err, res) => {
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

  it('should get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testTurnstilePoint)
      done()
    })
  })

  it('should modify turnstile access point on /api/v1/access_points/turnstile/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/turnstile/${testTurnstilePoint.uuid}`).send(updateTurnstilePoint).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateTurnstilePoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateTurnstilePoint)
      done()
    })
  })

  it('should delete turnstile access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testTurnstilePoint.uuid}`).end((err, res) => {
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

  // --------------------------- TURNSTILE WITH CARD BOX ACCESS POINT ---------------------------

  it('should add new turnstile with card box access point on /api/v1/access_points/turnstile_with_card_box POST', done => {
    chai.request(server).post('/api/v1/access_points/turnstile_with_card_box').send(testBoxPoint).end((err, res) => {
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

  it('should get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testBoxPoint)
      done()
    })
  })

  it('should modify turnstile with card box access point on /api/v1/access_points/turnstile_with_card_box/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/turnstile_with_card_box/${testBoxPoint.uuid}`).send(updateBoxPoint).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateBoxPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateBoxPoint)
      done()
    })
  })

  it('should set access point state on /api/v1/access_points/<UUID>/state/<state> POST', done => {
    chai.request(server).post(`/api/v1/access_points/${updateBoxPoint.uuid}/state/BLOCKED`).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateBoxPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('state')
      res.body.state.should.equal('BLOCKED')
      done()
    })
  })

  it('should delete turnstile with card box access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testBoxPoint.uuid}`).end((err, res) => {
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

  // --------------------------- MANTRAP ACCESS POINT ---------------------------

  it('should add new mantrap access point on /api/v1/access_points/mantrap POST', done => {
    chai.request(server).post('/api/v1/access_points/mantrap').send(testMantrapPoint).end((err, res) => {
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

  it('should get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testMantrapPoint)
      done()
    })
  })

  it('should modify mantrap access point on /api/v1/access_points/mantrap/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/mantrap/${testMantrapPoint.uuid}`).send(updateMantrapPoint).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateMantrapPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateMantrapPoint)
      done()
    })
  })

  it('should set access point state on /api/v1/access_points/<UUID>/state/<state> POST', done => {
    chai.request(server).post(`/api/v1/access_points/${updateMantrapPoint.uuid}/state/BLOCKED`).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateMantrapPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('state')
      res.body.state.should.equal('BLOCKED')
      done()
    })
  })

  it('should delete mantrap access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testMantrapPoint.uuid}`).end((err, res) => {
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

  // --------------------------- BARRIER ACCESS POINT ---------------------------

  it('should add new barrier access point on /api/v1/access_points/barrier POST', done => {
    chai.request(server).post('/api/v1/access_points/barrier').send(testBarrierPoint).end((err, res) => {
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

  it('should get all access points on /api/v1/access_points GET', done => {
    chai.request(server).get('/api/v1/access_points').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testBarrierPoint)
      done()
    })
  })

  it('should modify barrier box access point on /api/v1/access_points/barrier/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/access_points/barrier/${testBarrierPoint.uuid}`).send(updateBarrierPoint).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateBarrierPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateBarrierPoint)
      done()
    })
  })

  it('should set access point state on /api/v1/access_points/<UUID>/state/<state> POST', done => {
    chai.request(server).post(`/api/v1/access_points/${updateBarrierPoint.uuid}/state/BLOCKED`).end((err, res) => {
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
    chai.request(server).get(`/api/v1/access_points/${updateBarrierPoint.uuid}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('state')
      res.body.state.should.equal('BLOCKED')
      done()
    })
  })

  it('should delete barrier access point on /api/v1/access_points/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/access_points/${testBarrierPoint.uuid}`).end((err, res) => {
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
