const config = require('config')
const http = config.https ? require('https') : require('http')
const { v1: genUuid } = require('uuid')

let TOKEN = ''

class SkdFiller {

  static async setupToken(login, password) {
    const data = await this.postObject('login', { login: login || config.api_server.login, password: password || config.api_server.password })
    TOKEN = JSON.parse(data).token
  }

  static async generateCard() {
    const card = {
      code: '12345',
      privilege: 1,
      disposable: false,
      expire: Date.now() + 1000000
    }

    await this.postObject('cards', card)

    return card
  }

  static async generateEmployee(cards = [], profile) {
    const empl = {
      uuid: genUuid(),
      surname: 'Testsurname',
      name: 'Testname',
      second_name: 'Testsecondname',
      access_profile: profile,
      access_point: '',
      pin: '',
      cards
    }

    await this.postObject('staff', empl)

    return empl
  }

  static async generateAccessPoint(reader) {
    const point = {
      uuid: genUuid(),
      type: 'single',
      name: 'Test single access point',
      state: 'NORMAL',
      privilege: 1,
      remote_button: '',
      reader,
      button: '',
      terra: '',
      lock: '',
      open_sensor: '',
      identification_method: 'card'
    }

    await this.postObject('access_points/single', point)

    return point
  }

  static async generateReader(db) {
    const device = {
      uuid: genUuid(),
      controller: config.serial,
      address: '/1/1',
      name: 'Test reader',
      vendor: 'Test',
      baudrate: 115200,
      subdevices: [{
        type: 'reader',
        name: 'Test reader',
        address: '/reader/0',
        access_point: ''
      }]
    }

    await new Promise((resolve, reject) => {
      const dev = { ...device }
      const subs = dev.subdevices
      delete dev.subdevices
      const multi = db.multi()

      multi.select(1)
      multi.hmset(`device:${dev.uuid}`, dev)
      multi.set(`device_search:${config.serial}:${dev.address}`, dev.uuid)
      subs.forEach(sub => {
        multi.hmset(`device_subdev:${dev.uuid}:${sub.address}`, sub)
      })
      multi.select(0)

      multi.exec((err, res) => {
        if (err) { reject(`Error recording device to db: ${err.message}`) }
        else (resolve())
      })
    })

    return device
  }

  static async generateAccessProfile(points) {
    const profile = {
      uuid: genUuid(),
      name: 'Test profile',
      access_points: points.map(point => ({
        uuid: point,
        schedule_uuid: ''
      }))
    }

    await this.postObject('access_profiles', profile)

    return profile
  }

  static postObject(name, obj) {
    const options = {
      host: config.api_server.host,
      port: config.api_server.port,
      path: `/api/v1/${name}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    }

    if (TOKEN) { options.headers.Authorization = `Bearer ${TOKEN}` }

    return new Promise((resolve, reject) => {
      const req = http.request(options, res => {
        let data = ''
        res.on('data', chunk => data += chunk.toString())

        res.on('end', () => {
          if (res.statusCode !== 201 && res.statusCode !== 200) {
            let message = 'Unknown error'
            try {
              message = JSON.parse(data).message
            } catch (err) {
              // Parser error
            }
            reject(`Error adding test ${name} with code ${res.statusCode}: ${message}`)
          } else {
            resolve(data)
          }
        })
      })

      req.on('error', err => reject(`Error making ${name} POST: ${err.message}`))

      req.write(JSON.stringify(obj))
      req.end()
    })
  }
}

module.exports = SkdFiller