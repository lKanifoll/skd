process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const fs = require('fs')
const genUuid = require('uuid/v1')
const Base64 = require('js-base64').Base64

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.IMAGES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const uuid = genUuid()
const jpeg = Base64.encode(fs.readFileSync(path.join(__dirname, 'data/jpeg.jpg')))
const testImage = { uuid: uuid, image_data: jpeg }
const updateImage = { uuid: testImage.uuid, image_data: Base64.encode(fs.readFileSync(path.join(__dirname, 'data/jpeg2.jpg'))) }

describe('images', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      db.hmset('staff:' + uuid, 'uuid', uuid)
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

  it('should add new image on /api/v1/images POST', done => {
    chai.request(server).post(`/api/v1/images`).send(testImage)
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

  it('should get image on /api/v1/images/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/images/${testImage.uuid}`)
      .then(res => {
        should.exist(res)
        res.should.have.status(200)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.deep.equal(testImage)
        done()
      })
      .catch(err => {
        done(err)
      })
  })

  it('should update image data on /api/v1/images/<UUID> PUT', done => {
    chai.request(server).put(`/api/v1/images/${testImage.uuid}`).send(updateImage).end((err, res) => {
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

  it('should get updated image on /api/v1/images/<UUID> GET', done => {
    chai.request(server).get(`/api/v1/images/${testImage.uuid}`)
      .then(res => {
        should.exist(res)
        res.should.have.status(200)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.deep.equal(updateImage)
        done()
      })
      .catch(err => {
        done(err)
      })
  })

  it('should return 404 error on non-existent image deletion on /api/v1/images/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/images/${genUuid()}`).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(404)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('success')
      res.body.success.should.equal(false)
      done()
    })
  })

  it('should delete image on /api/v1/images/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/images/${testImage.uuid}`).end((err, res) => {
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
}) // describe
