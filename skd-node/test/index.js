process.env.NODE_ENV = 'test'
const path = require('path')
const app = require(path.join(__dirname, '../server'))

let server = null

describe('all', () => {
  before(done => {
    app.on('SkdStarted', httpServer => {
      server = httpServer
      done()
    })
  })

  require(path.join(__dirname, './cards'))
  require(path.join(__dirname, './staff'))
  require(path.join(__dirname, './devices'))
  require(path.join(__dirname, './access_points'))
  require(path.join(__dirname, './access_profiles'))
  require(path.join(__dirname, './schedules'))
  require(path.join(__dirname, './audit_events'))
  require(path.join(__dirname, './access_events'))
  require(path.join(__dirname, './directories'))
  require(path.join(__dirname, './staff_properties'))
  require(path.join(__dirname, './images'))
  require(path.join(__dirname, './network'))
  require(path.join(__dirname, './date_time'))
  require(path.join(__dirname, './device_search'))
  require(path.join(__dirname, './auth_users'))
  require(path.join(__dirname, './certificate'))

  after(done => {
    server.close(() => { done() })
  })
})
