const config = require('config')
const redis = require('redis')
const path = require('path')
const chai = require('chai')
const intel = require('intel')
const SkdFiller = require(path.join(__dirname, '../utils/skd-filler'))
const DbUtils = require(path.join(__dirname, '../utils/db-utils'))
const MqttUtils = require(path.join(__dirname, '../utils/mqtt-utils'))
const CheckUtils = require(path.join(__dirname, '../utils/check-utils'))

const should = chai.should()

chai.use(require('chai-http'))
const log = intel.getLogger('ACCESS_TEST.BY_PIN')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

let client = null

const readerEvent = {
  timestamp: Date.now(),
  type: 'KEY PRESSED',
  data: '12345#',
  device_addr: '',
  subdev_addr: ''
}

const testData = {
}

describe('access by pin', () => {
  before(async () => {
    DbUtils.setupDb()

    const admin = await DbUtils.readUser('admin')

    await new Promise((resolve, reject) => db.flushall(err => {
      if (err) { reject(new Error(`Error flushing db: ${err}`)) }
      else { resolve() }
    }))

    await DbUtils.writeUser(admin)

    const module = await SkdFiller.generateAccessModule()
    const pinPoint = await SkdFiller.generateSingleAccessPoint({
      privilege: 1,
      reader: `${module.uuid}:${module.subdevices[0].address}`,
      pin_code: '12345'
    })
    const point = await SkdFiller.generateSingleAccessPoint({
      privilege: 1,
      reader: `${module.uuid}:${module.subdevices[1].address}`,
      identification_method: 'card_or_pin'
    })

    const profile = await SkdFiller.generateAccessProfile({ access_points: [{ uuid: point.uuid, schedule_uuid: '' }] })
    const employee = await SkdFiller.generateEmployee({ pin: '1111', access_profile: profile.uuid })

    testData.access_module = module
    testData.pin_access_point = pinPoint
    testData.access_point = point
    testData.employee = employee

    // Authorize
    await SkdFiller.setupToken()

    // Mqtt connection
    log.info('Connecting to MQTT client')
    client = await MqttUtils.connectToMqtt([`/${config.serial}/commands/access`, `/${config.serial}/events/access`])
    log.info('Successfully connected to MQTT')
  })

  it('should grand access through access point by access point pin code', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = '12345#'
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[0].address

      const props = {
        type: 'ALLOWED',
        reason: 'PIN CODE',
        access_point_uuid: testData.pin_access_point.uuid,
        pin: 'ACCEPTED'
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should grand access through access point by access point pin code under duress', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = '12344#'
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[0].address

      const props = {
        type: 'ALLOWED',
        reason: 'DURESS PIN CODE',
        access_point_uuid: testData.pin_access_point.uuid,
        pin: 'DURESS'
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should grand access for employee through access point by personal pin code', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = '1111#'
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[1].address

      const props = {
        type: 'ALLOWED',
        reason: 'ACCESS PROFILE',
        access_point_uuid: testData.access_point.uuid,
        user_uuid: testData.employee.uuid,
        pin: 'ACCEPTED'
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should not grand access for employee through access point by wrong pin code', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = '2222#'
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[1].address

      const props = {
        type: 'FORBIDDEN',
        reason: 'WRONG PIN CODE',
        access_point_uuid: testData.access_point.uuid,
        user_uuid: '',
        pin: 'REJECTED'
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  after(async () => {
    const admin = await DbUtils.readUser('admin')
    await new Promise(resolve => db.flushall(resolve))
    await DbUtils.writeUser(admin)
    DbUtils.releaseDb()
    if (client) { client.end() }
    db.quit()
  })
})