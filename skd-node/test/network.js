process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const network = require('network')
const intel = require('intel')
const dns = require('dns')
const should = chai.should()

chai.use(chaiHttp)


const log = intel.getLogger('TEST.NETWORK')
let config = {}

describe('images', () => {
  before(done => {
    network.get_active_interface((err, iface) => {
      if (err) { res.status(500).json({ success: false, message: err }); return}
      const servers = dns.getServers()
      config = {
        dhcp: true,
        address: iface.ip_address,
        netmask: iface.netmask,
        gateway: iface.gateway_ip,
        mac_address: iface.mac_address,
        dns1: servers[0] || '0.0.0.0',
        dns2: servers[1] || '0.0.0.0',
      }

      log.info(`Got network config: ${JSON.stringify(config)}`)
      done()
    })
  })

  it('should get network configuration on /api/v1/network GET', done => {
    chai.request(server).get('/api/v1/network').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(config)
      done()
    })
  })

  it('should change network configuration on /api/v1/network POST', done => {
    chai.request(server).post('/api/v1/network').send(config).end((err, res) => {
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
