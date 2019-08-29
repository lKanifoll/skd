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
const log = intel.getLogger('TEST.CARDS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testCard = {
  'code': 999999,
  'privilege': 1,
  'user_uuid': '',
  'comment': 'macha test card'
}

describe('cards', () => {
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

  it('should add new card on /api/v1/cards POST', done => {
    chai.request(server).post('/api/v1/cards').send(testCard).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(201)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(true)
      done()
    })
  })

  it('should get card on /api/v1/cards/<code> GET', done => {
    chai.request(server).get(`/api/v1/cards/${testCard.code}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(testCard)
      done()
    })
  })

  it('should find card on /api/v1/cards/search?search_query=99&page_size=15 GET', done => {
    chai.request(server).get(`/api/v1/cards/search?search_query=99&page_size=15`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(1)
      res.body.should.have.property('cursor')
      res.body.cursor.should.equal(0)
      res.body.should.have.property('cards')
      res.body.cards.should.be.a('array')
      res.body.cards.length.should.equal(1)
      res.body.cards[0].should.deep.equal(testCard)
      done()
    })
  })

  it('should modify card on /api/v1/cards/<code> PUT', done => {
    testCard.privilege = 3
    testCard.comment = 'mocha test card modified'
    chai.request(server).put(`/api/v1/cards/${testCard.code}`).send(testCard).end((err, res) => {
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

  it('should list all cards on /api/v1/cards?page=1&page_size=10 GET', done => {
    chai.request(server).get('/api/v1/cards?page=1&page_size=10').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testCard)
      done()
    })
  })

  it('should delete card on /api/v1/cards/<code> DELETE', done => {
    chai.request(server).delete(`/api/v1/cards/${testCard.code}`).end((err, res) => {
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
