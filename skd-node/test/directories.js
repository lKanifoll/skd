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

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.DIRECTORIES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testDir = {
  name: 'Test directory',
  value_type: 'string',
  values: [ 'value1', 'value2', 'value3']
}

const testDir1 = {
  name: 'Тестовый справочник',
  value_type: 'integer',
  values: ["1", "2", "3", "4"]
}

describe('directories', () => {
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

  it('should add new directory on /api/v1/directories POST', done => {
    chai.request(server).post('/api/v1/directories').send(testDir)
      .then(res => {
        should.exist(res)
        res.should.have.status(201)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)

        return chai.request(server).post('/api/v1/directories').send(testDir1)
      })
      .then(res => {
        should.exist(res)
        res.should.have.status(201)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)

        done()
      })
      .catch(err => {
        done(err)
      })
  })

  it('should get directory on /api/v1/directories/<name> GET', done => {
    chai.request(server).get(`/api/v1/directories/${testDir.name}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testDir)
      done()
    })
  })

  it('should modify directory on /api/v1/directories/<name> PUT', done => {
    testDir.values.push('new_value')
    const name = testDir.name
    testDir.name = 'New test name'
    chai.request(server).put(`/api/v1/directories/${name}`).send(testDir).end((err, res) => {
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

  it('should list all directories on /api/v1/directories GET', done => {
    chai.request(server).get('/api/v1/directories').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(2)
      res.body[0].should.deep.equal(testDir)
      res.body[1].should.deep.equal(testDir1)
      done()
    })
  })

  it('should delete directory on /api/v1/directories/<name> DELETE', done => {
    chai.request(server).delete(`/api/v1/directories/${testDir.name}`).end((err, res) => {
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
})
