process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const should = chai.should()
const fs = require('fs')

chai.use(chaiHttp)

let cert = null
let srvCert = null

describe('certificate', () => {
  before(done => {
    cert = fs.readFileSync(path.join(__dirname, '../cert/ca.crt')).toString()
    srvSert = fs.readFileSync(path.join(__dirname, '../cert/server.crt')).toString()
    done()
  })

  it('should get CA root certificate on /api/v1/certificate GET', done => {
    chai.request(server).get('/api/v1/certificate').query({ type: 'root' }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('certificate_file')
      res.body.certificate_file.should.equal(cert)
      res.body.should.have.property('type')
      res.body.type.should.equal('root')
      done()
    })
  })

  it('should get server certificate on /api/v1/certificate GET', done => {
    chai.request(server).get('/api/v1/certificate').query({ type: 'server' }).end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.have.property('certificate_file')
      res.body.certificate_file.should.equal(srvSert)
      res.body.should.have.property('type')
      res.body.type.should.equal('server')
      done()
    })
  })
})
