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
const { v1: genUuid } = require('uuid')
const Base64 = require('js-base64').Base64

chai.use(chaiHttp)

const db = redis.createClient(config.redis_main)
const log = intel.getLogger('TEST.PLAN_IMAGES')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const uuid = genUuid()
const jpeg = Base64.encode(fs.readFileSync(path.join(__dirname, 'data/jpeg2.jpg')))
const testImage = { uuid: uuid, image_data: jpeg }
// const updateImage = { uuid: testImage.uuid, image_data: Base64.encode(fs.readFileSync(path.join(__dirname, 'data/jpeg2.jpg'))) }

describe('images', () => {
  before(done => {
    db.flushdb(err => {
      if (err) { throw new Error(`Error flushing redis before testing: ${err}`) }
      db.hmset('access_control_plan:' + uuid, 'uuid', uuid)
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

  it('should add new plan image on /api/v1/plan_images POST', () => {
    return chai.request(server).post(`/api/v1/plan_images`).send(testImage)
      .then(res => {
        should.exist(res)
        res.should.have.status(201)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.have.property('success')
        res.body.success.should.equal(true)
      })
  })

  it('should get plan image on /api/v1/plan_images/<UUID> GET', () => {
    return chai.request(server).get(`/api/v1/plan_images/${testImage.uuid}`)
      .then(res => {
        should.exist(res)
        res.should.have.status(200)
        res.should.json
        res.body.should.be.a('object')
        res.body.should.deep.equal(testImage)
      })
  })

  // it('should update plan image data on /api/v1/plan_images/<UUID> PUT', done => {
  //   chai.request(server).put(`/api/v1/plan_images/${testImage.uuid}`).send(updateImage).end((err, res) => {
  //     should.not.exist(err)
  //     should.exist(res)
  //     res.should.have.status(200)
  //     res.should.json
  //     res.body.should.be.a('object')
  //     res.body.should.have.property('success')
  //     res.body.success.should.equal(true)
  //     done()
  //   })
  // })

  // it('should get updated plan image on /api/v1/plan_images/<UUID> GET', () => {
  //   return chai.request(server).get(`/api/v1/plan_images/${testImage.uuid}`)
  //     .then(res => {
  //       should.exist(res)
  //       res.should.have.status(200)
  //       res.should.json
  //       res.body.should.be.a('object')
  //       res.body.should.deep.equal(updateImage)
  //     })
  // })

  it('should return 404 error on non-existent plan image deletion on /api/v1/plan_images/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/plan_images/${genUuid()}`).end((err, res) => {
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

  it('should delete plan image on /api/v1/plan_images/<UUID> DELETE', done => {
    chai.request(server).delete(`/api/v1/plan_images/${testImage.uuid}`).end((err, res) => {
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