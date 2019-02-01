const config = require('config')
const genUuid = require('uuid/v1')
const intel = require('intel')
const DateTime = require('luxon').DateTime
const http = require('http')
const redis = require('redis')

const log = intel.getLogger('SERVER.DEMO_GENERATOR')
const db = redis.createClient(config.redis_config)

db.on('error', err => { log.error(`Redis error: ${err}`) })

class DemoGenerator {
  constructor(mqttClient) {
    this.client_ = mqttClient
    this.timer_ = null

    this.devices_ = []
    this.accessPoints_ = []
    this.schedule_ = {}
    this.profile_ = {}
    this.cards_ = []
    this.staff_ = []
  }

  clearData() {
    this.staff_ = []
    this.devices_ = []
    this.accessPoints_ = []
    this.schedule_ = {}
    this.profile_ = {}
    this.cards_ = []
    this.staff_ = []
  }

  async generateData() {
    try {
      await this.realGenerateDemo()
      return Promise.resolve()
    } catch (err) {
      log.error(`Error generating demo: ${err.message}`)
      await this.deleteDevices()
      return Promise.reject(err)
    }
  }

  generateRandomEvent() {
    
  }

  startGeneratingEvents() {
    this.timer_ = setTimeout(() => {
      this.generateRandomEvent()
    }, (Math.random() * 5 + 5)*1000)
  }

  stopGeneratingEvents() {
    clearTimeout(this.timer_)
  }

  async removeGeneratedData() {
    const promises = []

    const data = [
      { path: '/api/v1/staff', objects: this.staff_ },
      { path: '/api/v1/access_profiles', objects: [this.profile_] },
      { path: '/api/v1/schedules', objects: [this.schedule_] },
      { path: '/api/v1/access_points', objects: this.accessPoints_ }
    ]
    data.forEach(item => {
      item.objects.forEach(obj => {
        promises.push(this.sendData('DELETE', `${item.path}/${obj.uuid}`, ''))
      })
    })

    this.cards_.forEach(card => {
      promises.push(this.sendData('DELETE', `/api/v1/cards/${card.code}`, ''))
    })

    await Promise.all(promises)
    await this.deleteDevices()

    return this.clearData()
  }

  sendData(method, path, data) {
    return new Promise((resolve, reject) => {
      const req = http.request({
        method: method,
        host: config.rest_api.host,
        port: config.rest_api.port,
        path: path,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data)
        }
      })

      req.write(data),
      req.end()
      req.on('response', res => { resolve(res.statusCode) })
      req.on('error', err => { reject(err) })
    })
  }

  saveDevices() {
    const promises = this.devices_.map(device => {
      return new Promise(resolve => {
        db.hmset(`device:${device.uuid}`, device, err => {
          if (err) {
            log.error(`Error setting device:${device.uuid}: ${err}`)
          }
          resolve()
        })
      })
    })

    return Promise.all(promises)
  }

  deleteDevices() {
    const promises = this.devices_.map(device => {
      return new Promise(resolve => {
        db.del(`device:${device.uuid}`, err => {
          if (err) { log.error(`Error deleting device:${device.uuid}: ${err}`) }
          resolve()
        })
      })
    })

    return Promise.all(promises)
  }

  sendAccessPoints() {
    const promises = this.accessPoints_.map(point => {
      return this.sendData('POST', '/api/v1/access_points', JSON.stringify(point))
    })

    return Promise.all(promises)
  }

  sendSchedule() {
    return this.sendData('POST', '/api/v1/schedules', JSON.stringify(this.schedule_))
  }

  sendAccessProfile() {
    return this.sendData('POST', '/api/v1/access_profiles', JSON.stringify(this.profile_))
  }

  sendCards() {
    const promises = this.cards_.map(card => {
      return this.sendData('POST', '/api/v1/cards', JSON.stringify(card))
    })

    return Promise.all(promises)
  }

  sendStaff() {
    const promises = this.staff_.map(employee => {
      return this.sendData('POST', '/api/v1/staff', JSON.stringify(employee))
    })

    return Promise.all(promises)
  }

  async realGenerateDemo() {
    log.debug(`Generating devices...`)
    const devices = [
      { name: 'демо ридер улица', type: 'reader' },
      { name: 'демо ридер выход на улицу', type: 'reader' },
      { name: 'демо замок главный вход', type: 'lock' },

      { name: 'демо ридер 1этаж', type: 'reader' },
      { name: 'демо ридер лестница - 1-этаж', type: 'reader' },
      { name: 'демо замок лестница 1 этаж', type: 'lock' },

      { name: 'демо ридер лестница - 2-этаж', type: 'reader' },
      { name: 'демо ридер 2 этаж', type: 'reader' },
      { name: 'демо замок лестница 2 этаж', type: 'lock' },
    ]
    this.generateDevices(devices)
    await this.saveDevices()
    log.debug('Devices OK')

    log.debug('Generating access points...')
    const aps = [
      { name: 'демо главный вход', side_a: 'улица', side_b: '1 этаж' },
      { name: 'демо лестница', side_a: '1 этаж', side_b: 'лестница' },
      { name: 'демо 2 этаж', side_a: 'лестница', side_b: '2 этаж' },
    ]
    this.generateAccessPoints(aps)

    // Assign devices to access points
    let idx = 0
    this.accessPoints_.forEach(point => {
      point.side_a_reader = this.devices_[idx].uuid
      point.side_b_reader = this.devices_[idx + 1].uuid
      point.devices = [this.devices_[idx + 2].uuid]
      idx += 3
    })
    await this.sendAccessPoints()
    log.debug('Access points OK')

    log.debug('Generating schedule...')
    this.generateSchedule('демо рабочая неделя')
    await this.sendSchedule()
    log.debug('Schedule OK')

    log.debug('Generating access profile...')
    this.generateAccessProfile('демо профиль доступа', this.accessPoints_, this.schedule_)
    await this.sendAccessProfile()
    log.debug('Access profile OK')

    log.debug('Generating cards...')
    this.generateCards([1111111, 2222222, 3333333, 4444444])
    await this.sendCards()
    log.debug('Cards OK')

    log.debug('Generating staff...')
    const staff = [
      { name: 'Петр', second_name: 'Семёнович', surname: 'Сидоров', card: 1111111 },
      { name: 'Иван', second_name: 'Петрович', surname: 'Ершов', card: 2222222 },
      { name: 'Семен', second_name: 'Сергеевич', surname: 'Мартынов', card: 3333333 },
      { name: 'Александр', second_name: 'Яковлевич', surname: 'Матвеев', card: 4444444 }
    ]
    this.generateStaff(staff, this.profile_)
    await this.sendStaff()
    log.debug('Staff OK')
  }

  generateDevices(options) {
    this.devices_ = options.map((option, idx) => {
      return {
        uuid: genUuid(),
        controller: config.serial,
        address: `0xtest${idx+1}`,
        name: option.name,
        type: option.type,
        access_point: ''
      }
    })
  }

  generateAccessPoints(options) {
    this.accessPoints_ = options.map(option => {
      return {
        uuid: genUuid(),
        name: option.name,
        side_a_reader: '',
        side_b_reader: '',
        side_a_terra: option.side_a,
        side_b_terra: option.side_b,
        devices: []
      }
    })
  }

  generateSchedule(name) {
    this.schedule_ = {
      uuid: genUuid(),
      name: name,
      intervals: [{ from: '9:00', to: '17:00' }],
      calendars: []
    }

    // Generate calendars
    const startYear = DateTime.local().year
    for (let i = startYear; i < startYear + 3; ++i) {
      let date = DateTime.local(i)
      const calendar = {}
      while (date.year === i) {
        if (date.weekday === 6 || date.weekday === 7) {
          calendar[date.toFormat('d.L')] = '0'
        } else {
          calendar[date.toFormat('d.L')] = '1'
        }
        date = date.plus({ days: 1 })
      }
      this.schedule_.calendars.push({ year: i, calendar: calendar })
    }
  }

  generateAccessProfile(name, accessPoints, schedule) {
    this.profile_ = {
      uuid: genUuid(),
      name: name,
      access_points: accessPoints.map(ap => { return { uuid: ap.uuid, schedule_uuid: schedule.uuid } })
    }
  }

  generateCards(codes) {
    this.cards_ = codes.map(code => {
      return {
        code: code,
        privilege: 1,
        user_uuid: '',
        comment: 'демо карта'
      }
    })
  }

  generateStaff(options, accessProfile) {
    this.staff_ = options.map(option => {
      return {
        uuid: genUuid(),
        name: option.name,
        second_name: option.second_name,
        surname: option.surname,
        position: 'демо работник',
        department: 'демо',
        access_profile: accessProfile.uuid,
        access_point: '',
        cards: [option.card]
      }
    })
  }
}

module.exports = DemoGenerator
