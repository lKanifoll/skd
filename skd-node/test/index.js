process.env.NODE_ENV = 'test'
const path = require('path')
const app = require(path.join(__dirname, '../server'))

const tests = {
  cards: () => { require(path.join(__dirname, './cards')) },
  staff: () => { require(path.join(__dirname, './staff')) },
  devices: () => { require(path.join(__dirname, './devices')) },
  access_points: () => { require(path.join(__dirname, './access_points')) },
  access_profiles: () => { require(path.join(__dirname, './access_profiles')) },
  schedules: () => { require(path.join(__dirname, './schedules')) },
  audit_events: () => { require(path.join(__dirname, './audit_events')) },
  access_events: () => { require(path.join(__dirname, './access_events')) },
  notification_events: () => { require(path.join(__dirname, './notification_events')) },
  directories: () => { require(path.join(__dirname, './directories')) },
  staff_properties: () => { require(path.join(__dirname, './staff_properties')) },
  images: () => { require(path.join(__dirname, './images')) },
  network: () => { require(path.join(__dirname, './network')) },
  date_time: () => { require(path.join(__dirname, './date_time')) },
  device_search: () => { require(path.join(__dirname, './device_search')) },
  auth_users: () => { require(path.join(__dirname, './auth_users')) },
  certificate: () => { require(path.join(__dirname, './certificate')) },
  osdp: () => { require(path.join(__dirname, './osdp')) },
  apb_export: () => { require(path.join(__dirname, './tt_export')) },
  apb_report: () => { require(path.join(__dirname, './tt_report')) },
  user_notifications: () => { require(path.join(__dirname, './user_notifications')) },
  access_points_automations: () => { require(path.join(__dirname, './access_points_automations')) },
  r3: () => { require(path.join(__dirname, './r3')) }
}

let server = null
describe('all', () => {
  before(done => {
    app.on('SkdStarted', httpServer => {
      server = httpServer
      done()
    })
  })

  if (process.env.EXEC_TEST) {
    console.log(`Executing ${process.env.EXEC_TEST} test`)
    tests[process.env.EXEC_TEST]()
  } else {
    console.log(`Executing all tests`)
    Object.keys(tests).forEach(key => {
      tests[key]()
    })
  }

  after(done => {
    server.close(() => { done() })
  })
})
