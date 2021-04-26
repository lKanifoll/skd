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
const log = intel.getLogger('ACCESS_TEST.BY_CARD')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))
db.on('connect', () => log.info(`Successfully connected to REDIS`))

let client = null

const readerEvent = {
  timestamp: Date.now(),
  type: 'CARD READ',
  data: '',
  device_addr: '',
  subdev_addr: ''
}

const testData = {
}

describe('access by card', () => {
  before(async () => {
    DbUtils.setupDb()

    log.info('Saving admin user before cleanup')
    const admin = await DbUtils.readUser('admin')

    await new Promise((resolve, reject) => db.flushall(err => {
      if (err) { reject(new Error(`Error flushing db: ${err}`)) }
      else { resolve() }
    }))

    await DbUtils.writeUser(admin)

    log.info('Setting up system through REST API')
    // Authorize
    await SkdFiller.setupToken()

    // Access
    const module = await SkdFiller.generateAccessModule({ name: 'Access module 1'})
    const doubleModule = await SkdFiller.generateAccessModule({ name: 'Access module 2', address: '/1/2' })
    const point = await SkdFiller.generateSingleAccessPoint({ privilege: 1, reader: `${module.uuid}:${module.subdevices[0].address}` })
    const personalPoint = await SkdFiller.generateSingleAccessPoint({ privilege: 1, reader: `${module.uuid}:${module.subdevices[1].address}` })
    const doublePoint = await SkdFiller.generateDoubleAccessPoint({ side_a_reader: `${doubleModule.uuid}:${doubleModule.subdevices[0].address}` })
    const profile = await SkdFiller.generateAccessProfile({ access_points: [{ uuid: point.uuid, schedule_uuid: '' }, { uuid: doublePoint.uuid, schedule_uuid: '' }] })
    const noPointProfile = await SkdFiller.generateAccessProfile()

    // User
    const card = await SkdFiller.generateCard({ code: '111111', privilege: 1 })
    const lowCard = await SkdFiller.generateCard({ code: '222222', privilege: 0 })
    const noPointCard = await SkdFiller.generateCard({ code: '333333', privilege: 1 })
    const personalCard = await SkdFiller.generateCard({ code: '444444', privilege: 0 })
    const employee = await SkdFiller.generateEmployee({ cards: [card.code, lowCard.code], access_profile: profile.uuid })
    const noPointEmployee = await SkdFiller.generateEmployee({ cards: [noPointCard.code], access_profile: noPointProfile.uuid })
    const personalPointEmployee = await SkdFiller.generateEmployee({ cards: [personalCard.code], access_point: personalPoint.uuid, access_profile: profile.uuid })

    testData.access_module = module
    testData.double_access_module = doubleModule
    testData.profile = profile
    testData.no_point_profile = noPointProfile
    testData.card = card
    testData.low_card = lowCard
    testData.no_point_card = noPointCard
    testData.employee = employee
    testData.no_point_employee = noPointEmployee
    testData.access_point = point
    testData.personal_point = personalPoint
    testData.double_point = doublePoint
    testData.personal_card = personalCard
    testData.personal_point_employee = personalPointEmployee

    // Mqtt connection
    log.info('Connecting to MQTT client')
    client = await MqttUtils.connectToMqtt([`/${config.serial}/commands/access`, `/${config.serial}/events/access`])
    log.info('Successfully connected to MQTT')
  })

  it('should grand access to employee by card with good access profile through single access point', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = testData.card.code
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[0].address

      const props = {
        type: 'ALLOWED',
        reason: 'ACCESS PROFILE',
        user_uuid: testData.employee.uuid,
        card_code: testData.card.code,
        access_point_uuid: testData.access_point.uuid,
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should grand access to employee by card with good access profile through double access point', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = testData.card.code
      readerEvent.device_addr = testData.double_access_module.address
      readerEvent.subdev_addr = testData.double_access_module.subdevices[0].address

      const props = {
        type: 'ALLOWED',
        reason: 'ACCESS PROFILE',
        user_uuid: testData.employee.uuid,
        card_code: testData.card.code,
        access_point_uuid: testData.double_point.uuid,
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should grand access to employee by card through personal access point', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = testData.personal_card.code
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[1].address

      const props = {
        type: 'ALLOWED',
        reason: 'ACCESS POINT',
        user_uuid: testData.personal_point_employee.uuid,
        card_code: testData.personal_card.code,
        access_point_uuid: testData.personal_point_employee.access_point
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should not grand access for unknown card', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = '331122'
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[0].address

      const props = {
        type: 'FORBIDDEN',
        reason: 'UNKNOWN CARD',
        user_uuid: '',
        card_code: readerEvent.data,
        access_point_uuid: testData.access_point.uuid,
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should not grand access for user with good access profile but with low card privilege', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = testData.low_card.code
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[0].address

      const props = {
        type: 'FORBIDDEN',
        reason: 'LOW CARD PRIVILEGE',
        user_uuid: testData.employee.uuid,
        card_code: testData.low_card.code,
        access_point_uuid: testData.access_point.uuid,
      }

      CheckUtils.makeAccessHandler(client, resolve, reject, props)
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
    })
  })

  it('should not grand access for user without access point in profile', () => {
    return new Promise((resolve, reject) => {
      readerEvent.timestamp = Date.now()
      readerEvent.data = testData.no_point_card.code
      readerEvent.device_addr = testData.access_module.address
      readerEvent.subdev_addr = testData.access_module.subdevices[0].address

      const props = {
        type: 'FORBIDDEN',
        reason: 'NOT IN PROFILE',
        user_uuid: testData.no_point_employee.uuid,
        card_code: testData.no_point_card.code,
        access_point_uuid: testData.access_point.uuid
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