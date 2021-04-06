process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')

chai.use(chaiHttp)

const log = intel.getLogger('TEST.OSDP_LINES_BACKUP')
const db = redis.createClient(config.redis_config)
db.on('error', err => log.error(`Redis error: ${err}`))

const testConfig = {
  backupers: [
    {
      controller: '0002',
      line_2: {
        controller: '0001',
        line: 1
      },
    }
  ]
}

const testUpdate = {
  backupers: [
    {
      controller: '0002',
      line_2: {
        controller: '0001',
        line: 1
      },
    }, {
      controller: '0003',
      line_2: {
        controller: '0001',
        line: 2
      }
    }
  ]
}

describe('r3', () => {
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

  it('should get empty OSDP lines backup config on /api/v1/osdp_lines_backup GET', done => {
    chai.request(server).get(`/api/v1/osdp_lines_backup`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal({ backupers: [] })
      done()
    })
  })

  it('should set new OSDP lines backup config on /api/v1/osdp_lines_backup PUT', done => {
    chai.request(server).put('/api/v1/osdp_lines_backup').send(testConfig).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get new OSDP lines config on /api/v1/osdp_lines_backup GET', done => {
    chai.request(server).get(`/api/v1/osdp_lines_backup`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testConfig)
      done()
    })
  })

  it('should set OSDP lines config backup update on /api/v1/osdp_lines_backup PUT', done => {
    chai.request(server).put('/api/v1/osdp_lines_backup').send(testUpdate).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get updated OSDP lines config backup /api/v1/osdp_lines_backup GET', done => {
    chai.request(server).get(`/api/v1/osdp_lines_backup`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testUpdate)
      done()
    })
  })

  it('should delete OSDP lines config /api/v1/osdp_lines_backup GET', done => {
    chai.request(server).delete(`/api/v1/osdp_lines_backup`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get empty OSDP lines backup config after delete on /api/v1/osdp_lines_backup GET', done => {
    chai.request(server).get(`/api/v1/osdp_lines_backup`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal({ backupers: [] })
      done()
    })
  })
})
