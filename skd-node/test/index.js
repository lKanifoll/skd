process.env.NODE_ENV = 'test'
const path = require('path')
const server = require(path.join(__dirname, '../server'))

describe('all', () => {
  before(done => {
    server.on('SkdStarted', () => {
      done()
    })
  })
  require(path.join(__dirname, './cards.js'))
  require(path.join(__dirname, './staff.js'))
})
