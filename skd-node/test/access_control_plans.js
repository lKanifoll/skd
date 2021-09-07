process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const redis = require('redis')
const { redis_main } = require('config')
const intel = require('intel')
const { v1: genUuid } = require('uuid')

chai.use(chaiHttp)

const db = redis.createClient(redis_main)
const log = intel.getLogger('TEST.ACCESS_CONTROL_PLANS')
db.on('error', err => { log.error(`Redis error: ${err}`) })

const planUuids = [genUuid(), genUuid(), genUuid()]

const testObj = {
	uuid: genUuid(),
	building: 'улица Декабристов',
	floor: '1',
	image: '',
	naturalWidth: 1920,
	naturalHeight: 1080,
	markers: JSON.stringify({
		[planUuids[0]]: {
			x: 420,
			y: 666,
			diameter: 10,
			pointUuid: planUuids[0]
		},
		[planUuids[1]]: {
			x: 500,
			y: 500,
			diameter: 20,
			pointUuid: planUuids[1]
		},
		[planUuids[2]]: {
			x: 1000,
			y: 1000,
			diameter: 5,
			pointUuid: planUuids[2]
		},
	})
}

const updateObj = {
	uuid: testObj.uuid,
	building: 'улица Вахтанга-Кикабидзе',
	floor: '49.5',
	image: '',
	naturalWidth: 1600,
	naturalHeight: 980,
	markers: JSON.stringify({
		[planUuids[0]]: {
			x: 820,
			y: 466,
			diameter: 12,
			pointUuid: planUuids[0]
		}
	})
}

function standardAnswer(err, res, done) {
	should.not.exist(err)
	should.exist(res)
	res.should.have.status(200)
	res.should.json
	res.body.should.be.a('object')
	res.body.should.have.property('success')
	res.body.success.should.equal(true)
	done()
}

describe('access-control-plan', () => {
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

	it('should add new image on /api/v1/access_control_plans POST', () => {
		return chai.request(server).post(`/api/v1/access_control_plans`).send(testObj)
			.then(res => {
				should.exist(res)
				res.should.have.status(201)
				res.should.json
				res.body.should.be.a('object')
				res.body.should.have.property('success')
				res.body.success.should.equal(true)
			})
	})

	it('should get biometry on /api/v1/access_control_plans/<id> GET', done => {
		chai.request(server).get(`/api/v1/access_control_plans/${testObj.uuid}`).end((err, res) => {
			should.not.exist(err)
			should.exist(res)
			res.should.have.status(200)
			res.should.json
			res.body.should.be.a('object')
			res.body.should.deep.equal(testObj)
			done()
		})
	})

	it('should modify biometry on /api/v1/access_control_plans/<id> PUT', done => {
		chai.request(server).put(`/api/v1/access_control_plans/${testObj.uuid}`).send(updateObj).end((err, res) => standardAnswer(err, res, done))
	})

	it('should list all biometry on /api/v1/access_control_plans GET', done => {
		chai.request(server).get('/api/v1/access_control_plans').end((err, res) => {
			should.not.exist(err)
			should.exist(res)
			res.should.have.status(200)
			res.should.json
			res.body.should.be.a('array')
			res.body.length.should.equal(1)
			res.body[0].should.deep.equal(updateObj)
			done()
		})
	})

	it('should delete biometry on /api/v1/access_control_plans/<id> DELETE', done => {
		chai.request(server).delete(`/api/v1/access_control_plans/${testObj.uuid}`).end((err, res) => standardAnswer(err, res, done))
	})
})
