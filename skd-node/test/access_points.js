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
const fs = require('fs')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const replica = redis.createClient(config.redis_replica)
const log = intel.getLogger('TEST.CARDS')
db.on('error', err => { log.error(`Redis error: ${err}`) })
replica.on('error', err => { log.error(`Redis replica error: ${err}`) })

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
    }
 ]
}

const testPoint = {
  uuid: uuid(),
  name: 'Дверь в туалет',
  type: 'SINGLE',
  privilege: 1,
  side_a_reader: `${testDevice1.uuid}:${testDevice1.subdevices[0].address}`,
  side_b_reader: `${testDevice2.uuid}:${testDevice2.subdevices[0].address}`,
  side_a_terra: 'Офис',
  side_b_terra: 'Туалет',
  side_a_apb: true,
  side_b_apb: false,
  devices: [`${testDevice2.uuid}:${testDevice2.subdevices[1].address}`]
}

const update = {
  uuid: testPoint.uuid,
  name: 'Дверь из проходной в офис',
  type: 'DOUBLE',
  privilege: 2,
  side_a_reader: testPoint.side_b_reader,
  side_b_reader: testPoint.side_a_reader,
  side_a_terra: 'Офис',
  side_b_terra: 'Проходная',
  side_a_apb: false,
  side_b_apb: true,
  devices: []
}

function writeDevice(device) {
  return new Promise((resolve, reject) => {
    const script = fs.readFileSync(path.join(__dirname, '../lua/device/create.lua'), 'utf-8')
    replica.eval(script, 2, device.uuid, config.serial, JSON.stringify(device), (err, res) => {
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
    replica.eval(script, 2, device.uuid, config.serial, (err, res) => {
      if (err) { reject (new Error(`Error deleting device ${device.uuid}: ${err}`)); return }
      resolve()
    })
  })
}

describe('access_points', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      const promises = [writeDevice(testDevice1), writeDevice(testDevice2)]
      Promise.all(promises).then(() => done())
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      Promise.all([deleteDevice(testDevice1), deleteDevice(testDevice2)])
        .then(() => {
          db.quit()
          replica.quit()
          done()
        })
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
