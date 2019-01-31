const config = require('config')
const genUuid = require('uuid/v1')
const DateTime = require('luxon').DateTime
const http = require('http')

class DemoGenerator {
  constructor() {
    this.staff_ = []
    this.devices_ = []
    this.accessPoints_ = []
    this.profile_ = {},
    this.schedule_ = {}
  }

  sendDemoData() {

  }

  generateDemo() {
    const devices = [
      { name: 'демо-ридер1-а', type: 'reader' },
      { name: 'демо-ридер1-b', type: 'reader' },
      { name: 'демо-замок1', type: 'lock' },
      { name: 'демо-ридер2-а', type: 'reader' },
      { name: 'демо-ридер2-b', type: 'reader' },
      { name: 'демо-замок2', type: 'lock' },
    ]
    generateDevices(devises)

    const aps = [
      { name: 'демо главный вход', side_a: 'улица', sid_b: '1 этаж' },
      { name: 'демо лестница', side_a: '1 этаж', sid_b: 'лестница' },
      { name: 'демо 2 этаж', side_a: 'лестница', sid_b: '2 этаж' },
    ]
    generateAccessPoints(aps)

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
        side_a_terra: options.side_a,
        side_b_terra: options.side_b,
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
      }
      this.schedule_.calendars.push({ year: i, calenar: calendar })
    }
  }

  generateAccessProfile(names) {

  }
}

module.exports = DemoGenerator
