process.env.NODE_ENV = 'test'
const path = require('path')
const app = require(path.join(__dirname, '../server'))
const SwaggerGenerator = require(path.join(__dirname, '../util/swagger-generator'))

const tests = {}
const tst = [
  'cards', 'staff', 'devices', 'access_points', 'access_profiles', 'schedules',
  'audit_events', 'access_events', 'notification_events', 'directories', 'staff_properties',
  'images', 'date_time', 'device_search', 'auth_users', 'certificate',
  'osdp', 'tt_export', 'tt_report', 'user_notifications', 'access_points_automations',
  'r3', 'tmp_access', 'roles', 'license_plate_recognition', 'check_access', 'biometry'
]
// 'network' - skipped

tst.forEach(item => tests[item] = () => require(path.join(__dirname, './' + item)))

let server = null
describe('all', () => {
  before(async () => {
    await new Promise(resolve => {
      app.on('SkdStarted', httpServer => {
        server = httpServer
        resolve()
      })
    })
    return SwaggerGenerator.generateStaff()
  })

  if (process.env.EXEC_TEST) {
    console.log(`Executing ${process.env.EXEC_TEST} test`)
    tests[process.env.EXEC_TEST]()
  } else {
    console.log(`Executing all tests`)
    for (const test in tests) {
      tests[test]()
    }
  }

  after(done => {
    server.close(() => { done() })
  })
})
