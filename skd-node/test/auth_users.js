process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const intel = require('intel')
const config = require('config')
const redis = require('redis')
const { v1: genUuid } = require('uuid')
const AuthUserModel = require(path.join(__dirname, '../nosql/auth-user'))
const configurator = require(path.join(__dirname, '../util/configurator'))

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.AUTH_USERS')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.critical(`Redis error: ${err}`))

const testUser = {
  login: 'testUser',
  password: 'password',
  user: genUuid().toUpperCase(),
  role: 'admin',
  exp: AuthUserModel.DEFAULT_TOKEN_LIFETIME
}

const testUserRet = {
  login: 'testUser',
  user: testUser.user.toLowerCase(),
  role: 'admin',
  exp: AuthUserModel.DEFAULT_TOKEN_LIFETIME
}

const updateUser = {
  login: testUser.login,
  password: 'new_password',
  user: '',
  role: 'user',
  exp: AuthUserModel.DEFAULT_TOKEN_LIFETIME
}

const updateUserRet = {
  login: testUser.login,
  user: '',
  role: 'user',
  exp: AuthUserModel.DEFAULT_TOKEN_LIFETIME
}

describe('auth_users', () => {
  before(async () => {
    await new Promise((resolve, reject) => {
      db.flushdb(err => {
        if (err) { reject(new Error(`Error flushing db: ${err}`)) }
        else { resolve() }
      })
    })

    await new Promise(resolve => {
      db.hset(`staff:${testUserRet.user}`, 'uuid', testUserRet.user, resolve)
    })

    configurator.is_basic_licence = false
    return AuthUserModel.createDefault()
  })

  after(done => {
    db.flushdb(() => {
      db.quit(done)
    })
  })

  it('should return default authorization user on /api/v1/auth_users GET', done => {
    chai.request(server).get('/api/v1/auth_users').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal({ login: 'admin', user: '', role: 'admin', exp: AuthUserModel.DEFAULT_TOKEN_LIFETIME})
      done()
    })
  })

  it('should add new authorization user on /api/v1/auth_users POST', done => {
    chai.request(server).post('/api/v1/auth_users').send(testUser).end((err, res) => {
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

  it('should get all authorization users on /api/v1/auth_users GET', done => {
    chai.request(server).get('/api/v1/auth_users').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.deep.equal(testUserRet)
      done()
    })
  })

  it('should login as ' + testUser.login + ' on /api/v1/login POST', done => {
    chai.request(server).post('/api/v1/login').send({ login: testUser.login, password: testUser.password }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('user')
      res.body.user.should.be.a('object')
      res.body.user.login.should.equal(testUser.login)
      res.body.should.have.property('token')
      res.body.token.should.be.a('string')
      done()
    })
  })

  it('should update authorization user data on /api/v1/auth_users/<login> PUT', done => {
    chai.request(server).put(`/api/v1/auth_users/${testUser.login}`).send(updateUser).end((err, res) => {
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

  it('should get updated authorization user on /api/v1/auth_users/<login> GET', done => {
    chai.request(server).get(`/api/v1/auth_users/${updateUser.login}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(updateUserRet)
      done()
    })
  })

  it('should login as ' + updateUser.login + ' on /api/v1/login POST', done => {
    chai.request(server).post('/api/v1/login').send({ login: updateUser.login, password: updateUser.password }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('user')
      res.body.user.should.be.a('object')
      res.body.user.login.should.equal(updateUser.login)
      res.body.should.have.property('token')
      res.body.token.should.be.a('string')
      done()
    })
  })

  it('should delete authorization user on /api/v1/auth_users/<login> DELETE', done => {
    chai.request(server).delete(`/api/v1/auth_users/${testUser.login}`).end((err, res) => {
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

  it('should login as ' + testUser.login + ' on /api/v1/login POST', done => {
    chai.request(server).post('/api/v1/login').send({ login: testUser.login, password: testUser.password }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(401)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      done()
    })
  })
})
