process.env.NODE_ENV = 'test'
const path = require('path')
const server = require(path.join(__dirname, '../server'))

let http = null

describe('all', () => {
  before(done => {
    server.on('SkdStarted', handler => {
      http = handler
      done()
    })
  })
  require(path.join(__dirname, './cards'))
  require(path.join(__dirname, './staff'))
  require(path.join(__dirname, './devices'))
  require(path.join(__dirname, './access_points'))
  require(path.join(__dirname, './access_profiles'))
  require(path.join(__dirname, './audit_events'))
  require(path.join(__dirname, './schedules'))

  after(done => {
    http.close(() => { done() })
  })
})
