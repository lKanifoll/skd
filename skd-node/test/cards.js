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
  code: '999999',
  privilege: 1,
  disposable: false,
  expire: 1571316736000,
  user_uuid: '',
  comment: 'macha test card',
  ext_privileges: []
}

const cards = [
  {
    code: '111999',
    privilege: 1,
    comment: 'card: 111999',
    disposable: true,
    expire: 1571316736000,
    user_uuid: '',
    ext_privileges: ['SET_ON_GUARD', 'UNSET_ON_GUARD']
  },
  {
    code: '222999',
    privilege: 2,
    disposable: false,
    expire: 1571316736000,
    comment: 'card: 222999',
    user_uuid: '',
    ext_privileges: []
  },
  {
    code: '333999',
    disposable: false,
    expire: 1571316736000,
    privilege: 1,
    comment: 'card: 333999',
    user_uuid: '',
    ext_privileges: []
  },
  {
    code: '444999',
    privilege: 1,
    disposable: false,
    expire: 1571316736000,
    comment: 'card: 444999',
    user_uuid: '',
    ext_privileges: []
  },
  {
    code: '555999',
    privilege: 1,
    disposable: false,
    expire: 1571316736000,
    comment: 'card: 555999',
    user_uuid: '',
    ext_privileges: []
  },
  {
    code: '666999',
    privilege: 1,
    disposable: false,
    expire: 1571316736000,
    comment: 'card: 666999',
    user_uuid: '',
    ext_privileges: []
  },
  {
    code: '777777',
    disposable: false,
    expire: 1571316736000,
    privilege: 1,
    comment: 'card: 777777',
    user_uuid: '',
    ext_privileges: []
  }
]

let cursor = 0

describe('cards', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      const multi = db.multi()
      for (const item of cards) {
        multi.rpush('cards_all', item.code)
        const ext = item.ext_privileges
        delete item.ext_privileges
        multi.hmset('card:' + item.code, item)
        multi.hset('card:' + item.code, 'ext_privileges', ext.join(','))
        item.ext_privileges = ext
        multi.hset('card:' + item.code, 'disposable', item.disposable ? '1': '')
      }
      multi.exec(err => {
        if (err) { throw new Error(`Error creating cards before testing: ${err}`) }
        done()
      })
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

  it('should find 5 cards on /api/v1/cards/search?search_query=99&page_size=5 GET', done => {
    chai.request(server).get(`/api/v1/cards/search?search_query=99&page_size=5`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('count')
      res.body.count.should.equal(7)
      res.body.should.have.property('cursor')
      res.body.cursor.should.equal(5)
      res.body.should.have.property('cards')
      res.body.cards.should.be.a('array')
      res.body.cards.length.should.equal(5)
      res.body.cards[0].should.deep.equal(cards[0])
      res.body.cards[1].should.deep.equal(cards[1])
      res.body.cards[2].should.deep.equal(cards[2])
      res.body.cards[3].should.deep.equal(cards[3])
      res.body.cards[4].should.deep.equal(cards[4])
      cursor = res.body.cursor
      done()
    })
  })

  it('should find 2 cards on /api/v1/cards/search?search_query=99&page_size=5&cursor=<search_cursor> GET', done => {
    chai.request(server).get(`/api/v1/cards/search?search_query=99&page_size=5&cursor=${cursor}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.not.have.property('count')
      res.body.should.have.property('cursor')
      res.body.cursor.should.equal(0)
      res.body.should.have.property('cards')
      res.body.cards.should.be.a('array')
      res.body.cards.length.should.equal(2)
      res.body.cards[0].should.deep.equal(cards[5])
      res.body.cards[1].should.deep.equal(testCard)
      done()
    })
  })

  it('should find 1 card on /api/v1/cards/search?search_query=777&page_size=5 GET', done => {
    chai.request(server).get(`/api/v1/cards/search?search_query=777&page_size=5`).end((err, res) => {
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
      res.body.cards[0].should.deep.equal(cards[6])
      done()
    })
  })

  it('should modify card on /api/v1/cards/<code> PUT', done => {
    testCard.privilege = 3
    testCard.comment = 'mocha test card modified'
    testCard.disposable = true
    testCard.ext_privileges = ['SET_AP_STATE', 'CONFIRM_ACCESS']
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
      res.body.length.should.equal(8)
      res.body[7].should.deep.equal(testCard)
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
