const config = require('config')
const http = config.https ? require('https') : require('http')
const { v1: genUuid } = require('uuid')
const path = require('path')
const DbUtils = require(path.join(__dirname, 'db-utils'))

let TOKEN = ''

class SkdFiller {

  static async setupToken(login, password) {
    const data = await this.postObject('login', { login: login || config.api_server.login, password: password || config.api_server.password })
    TOKEN = JSON.parse(data).token
  }

  static async generateCard(options = {}) {
    const card = {
      code: '12345',
      privilege: 1,
      disposable: false,
      expire: Date.now() + 1000000,
      ...options
    }

    await this.postObject('cards', card)

    return card
  }

  static async generateEmployee(options = {}) {
    const empl = {
      uuid: genUuid(),
      surname: 'Testsurname',
      name: 'Testname',
      second_name: 'Testsecondname',
      access_profile: '',
      access_point: '',
      pin: '',
      cards: [],
      ...options
    }

    await this.postObject('staff', empl)

    return empl
  }

  static async generateSingleAccessPoint(options = {}) {
    const point = {
      uuid: genUuid(),
      type: 'single',
      name: 'Test single access point',
      state: 'NORMAL',
      privilege: 1,
      remote_button: '',
      reader: '',
      button: '',
      terra: '',
      lock: '',
      open_sensor: '',
      identification_method: 'card',
      ...options
    }

    await this.postObject('access_points/single', point)

    return point
  }

  static async generateDoubleAccessPoint(options = {}) {
    const point = {
      uuid: genUuid(),
      type: 'double',
      name: 'Test double access point',
      state: 'NORMAL',
      privilege: 1,
      remote_button: '',
      side_a_reader: '',
      side_b_reader: '',
      side_a_terra: '',
      side_b_terra: '',
      side_a_apb: false,
      side_b_apb: false,
      side_a_identification_method: 'card',
      side_b_identification_method: 'card',
      lock: '',
      open_sensor: '',
      ...options
    }

    await this.postObject('access_points/double', point)

    return point
  }

  static async generateAccessModule(options = {}) {
    const device = {
      uuid: genUuid(),
      controller: config.serial,
      address: '/1/1',
      name: 'Test access module',
      vendor: 'Test',
      baudrate: 115200,
      subdevices: [{
        type: 'reader',
        name: 'Test reader 0',
        address: '/reader/0',
        baudrate: 115200,
        access_point: ''
      }, {
        type: 'reader',
        name: 'Test reader 1',
        address: '/reader/1',
        baudrate: 115200,
        access_point: ''
      }],
      ...options
    }

    await DbUtils.writeDevice(device)

    return device
  }

  static async generateAccessProfile(options = {}) {
    const profile = {
      uuid: genUuid(),
      name: 'Test profile',
      access_points: [],
      ...options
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