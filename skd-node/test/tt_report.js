process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const { v1: genUuid } = require('uuid')

chai.use(chaiHttp)

const db = redis.createClient(config.redis_config)
const log = intel.getLogger('TEST.TT_REPORT')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const testConfig = {
  uuid: genUuid(),
  name: 'Test config',
  period: 'day',
  outer_zones: ['Улица', ''],
  inner_zones: ['Холл', 'Лестница'],
  staff_filter: [{ prop_name: 'Подразделение', prop_values: ['Департамент разработки', 'Бухгалтерия'] }],
  work_start_time: "09:00",
  work_end_time: "17:30",
  work_day_length_min: 8*60,
  lunch_break: '02:00',
  count_time_mode: true,
  lunch_break_mode: true,
  use_zones: true,
  lunch_calc_day_end: true,
}

const updateConfig = {
  uuid: testConfig.uuid,
  period: 'day',
  name: 'Test config name',
  outer_zones: ['Улица', ''],
  inner_zones: ['Холл', 'Лестница', 'Коридор:1:Главный офис'],
  staff_filter: [{ prop_name: 'Подразделение', prop_values: ['Департамент разработки']}],
  work_start_time: "09:00",
  work_end_time: "17:30",
  work_day_length_min: 9*60,
  lunch_break: '01:00',
  count_time_mode: false,
  lunch_break_mode: true,
  use_zones: false,
  lunch_calc_day_end: false,
}

describe('tt_report', () => {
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

  it('should add new tt report configuration on /api/v1/tt_report/configs POST', done => {
    chai.request(server).post('/api/v1/tt_report/configs').send(testConfig).end((err, res) => {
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

  it('should get all tt report configurations on /api/v1/tt_report/configs GET', done => {
    chai.request(server).get('/api/v1/tt_report/configs').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(1)
      res.body[0].should.be.a('object')
      res.body[0].should.eql(testConfig)
      done()
    })
  })

  it ('should modify tt report configurations on /api/v1/tt_report/configs/<UUID> PUT', done => {
    chai.request(server).put('/api/v1/tt_report/configs/' + testConfig.uuid).send(updateConfig).end((err, res) => {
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

  it('should get tt report configuration by UUID on /api/v1/tt_report/configs/<UUID> GET', done => {
    chai.request(server).get('/api/v1/tt_report/configs/' + testConfig.uuid).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.eql(updateConfig)
      done()
    })
  })

  it('should delete tt report configuration by UUID on /api/v1/tt_report/configs/<UUID> DELETE', done => {
    chai.request(server).delete('/api/v1/tt_report/configs/' + testConfig.uuid).end((err, res) => {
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

  it('should get no tt report configurations on /api/v1/tt_report/configs GET after deletion', done => {
    chai.request(server).get('/api/v1/tt_report/configs').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('array')
      res.body.length.should.equal(0)
      done()
    })
  })

})
