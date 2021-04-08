const config = require('config')
const redis = require('redis')
const path = require('path')
const SkdFiller = require(path.join(__dirname, '../utils/skd-filler'))
const chai = require('chai')
const mqtt = require('mqtt')
const should = chai.should()

chai.use(require('chai-http'))
const db = redis.createClient(config.redis_main)

const readerEvent = {
  type: 'CARD READ',
  data: '',
  device_addr: '',
  subdev_addr: ''
}

function connectToMqtt(topics) {
  return new Promise(resolve => {
    const client = mqtt.connect(config.mqtt_server)
    client.on('error', err => console.error(`MQTT error: ${err.message}`))
    client.on('connect', () => {
      if (topics && topics.length) {
        client.subscribe(topics, { qos: 2 }, () => resolve(client))
      } else {
        resolve(client)
      }
    })
  })
}

function getUser() {
  return new Promise((resolve, reject) => {
    db.hgetall('auth_user:admin', (err, res) => {
      if (err) { reject(new Error(`Error reading admin user: ${err}`)) }
      else { resolve(res) }
    })
  })
}

function setUser(user) {
  return new Promise((resolve, reject) => {
    const multi = db.multi()

    multi.rpush('auth_users_all', user.login)
    multi.hmset(`auth_user:${user.login}`, user)

    multi.exec(err => {
      if (err) { reject(new Error(`Error writing ${user.login}: ${err}`)) }
      else { resolve() }
    })
  })
}

describe('access by card', () => {
  before(async () => {
    const admin = await getUser()

    await new Promise((resolve, reject) => db.flushall(err => {
      if (err) { reject(new Error(`Error flushing db: ${err}`)) }
      else { resolve() }
    }))

    await setUser(admin)

    // Authorize
    await SkdFiller.setupToken()

    // Access
    const reader = await SkdFiller.generateReader(db)
    const point = await SkdFiller.generateAccessPoint(`${reader.uuid}:${reader.subdevices[0].address}`)
    const profile = await SkdFiller.generateAccessProfile([point.uuid])

    // User
    const card = await SkdFiller.generateCard()
    await SkdFiller.generateEmployee([card.code], profile.uuid)

    // Setup event
    readerEvent.data = card.code
    readerEvent.device_addr = reader.address
    readerEvent.subdev_addr = reader.subdevices[0].address
  })

  it('should grand access to employee by card with good access profile', async () => {
    const client = await connectToMqtt(['/+/commands/access'])
    return new Promise(resolve => {
      client.on('message', (_topic, message) => {
        const event = JSON.parse(message)
        if (event.card_code !== readerEvent.data) { return }

        event.should.have.property('type')
        event.type.should.equal('ALLOWED')
        event.should.have.property('reason')
        event.reason.should.equal('ACCESS PROFILE')
        event.should.have.property('user_uuid')

        resolve()
        client.end()
      })

      readerEvent.timestamp = Date.now()
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
      setTimeout(() => client.end(), 2000)
    })
  })

  it('should not grand access for unknown card', async () => {
    const client = await connectToMqtt(['/+/commands/access'])
    return new Promise(resolve => {
      client.on('message', (_topic, message) => {
        const event = JSON.parse(message)
        if (event.card_code !== readerEvent.data) { return }

        event.should.have.property('type')
        event.type.should.equal('FORBIDDEN')
        event.should.have.property('reason')
        event.reason.should.equal('UNKNOWN CARD')
        event.should.have.property('user_uuid')
        event.user_uuid.should.equal('')

        resolve()
        client.end()
      })

      readerEvent.timestamp = Date.now()
      readerEvent.data = '331122'
      client.publish(`/${config.serial}/events/hardware`, JSON.stringify(readerEvent), { qos: 2 })
      setTimeout(() => client.end(), 2000)
    })
  })

  after(async () => {
    const admin = await getUser()
    await new Promise(resolve => db.flushall(resolve))
    await setUser(admin)
    db.quit()
  })
})