process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const intel = require('intel')
const config = require('config')
const redis = require('redis')
const AuthCheckUtil = require(path.join(__dirname, '../util/auth-check'))
const configurator = require(path.join(__dirname, '../util/configurator'))

configurator.is_basic_licence = false

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.AUTH_USERS')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.critical(`Redis error: ${err}`))

const allRoles = AuthCheckUtil.roles
const allPaths = [
  '/api/v1/firmware_update',
  '/api/v1/osdp_update',
  '/api/v1/licence',
  // '/api/v1/login',
  // '/api/v1/extend_session',
  // '/api/v1/cards',
  // '/api/v1/staff',
  // '/api/v1/devices',
  '/api/v1/access_points',
  '/api/v1/access_profiles',
  // '/api/v1/audit_events',
  // '/api/v1/access_events',
  '/api/v1/notification_events/user_defined_notifications',
  '/api/v1/notification_events/error_codes',
  // '/api/v1/notification_events',
  '/api/v1/schedules',
  '/api/v1/info',
  '/api/v1/directories',
  '/api/v1/staff_properties',
  // '/api/v1/commands',
  // '/api/v1/images',
  '/api/v1/network',
  '/api/v1/date_time',
  '/api/v1/device_search',
  '/api/v1/auth_users',
  '/api/v1/certificate',
  '/api/v1/controller_search',
  // '/api/v1/share_vpn',
  // '/api/v1/vpn',
  // '/api/v1/osdp',
  // '/api/v1/serial',
  '/api/v1/licence',
  // '/api/v1/tt_export',
  // '/api/v1/tt_report',
  '/api/v1/access_points_automations',
  '/api/v1/onvif',
  // '/api/v1/r3',
  '/api/v1/tmp_access',
  // '/sse'
]

describe('roles', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      done()
    })
  })

  after(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis after testing: ${err}`) }
      db.quit()
      done()
    })
  })

  for (let i=0; i<allPaths.length; i++) {
    const path = allPaths[i]
    for (const key in allRoles) {
      it(`should return default authorization user on ${path} and role ${key} in GET`, done => {
        process.env.USER_ROLE = key
        chai.request(server).get(path).end((err, res) => {
          should.not.exist(err)
          should.exist(res)
          if (key === 'installer' && allRoles[key].indexOf(path) === -1) {
            res.should.have.status(403)
          } else {
            res.should.have.status(200)
          }
          process.env.USER_ROLE = null
          done()
        })
      })
    }
  }
})
