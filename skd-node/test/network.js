process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const network = require('network')
const intel = require('intel')
const dns = require('dns')
const mqtt = require('mqtt')
const config = require('config')
const { exec } = require('child_process')

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.NETWORK')
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic
let networkConf = {}
let client = null

describe('network', () => {
  before(done => {
    // Get current network config to check API
    network.get_active_interface((err, iface) => {
      if (err) { log.error(`Error getting network config: ${err}`); return }
      const servers = dns.getServers()
      networkConf = {
        dhcp: false,
        address: iface.ip_address,
        netmask: iface.netmask,
        gateway: iface.gateway_ip,
        mac_address: iface.mac_address
      }

      if (servers[0]) { networkConf.dns1 = servers[0] }
      if (servers[1]) { networkConf.dns2 = servers[1] }

      exec(`ip -4 address show dev ${iface.name} dynamic`, (err, stdout, stderr) => {
        if (err) {
          log.error(`Error getting DHCP flag: ${err.message}, stderr: ${stderr}`)
          res.status(500).json({ success: false, message: `Error getting interface DHCP flag` })
          return
        }
        if (stdout.length) { networkConf.dhcp = true }

        log.info(`Got network config: ${JSON.stringify(networkConf)}`)

        // Configure MQTT to emulate success reply on set
        client = mqtt.connect(config.mqtt_server)
        client.on('connect', () => {
          log.info(`Successfully connected to MQTT server ${config.mqtt_server}`)
          client.subscribe(setTopic, err => {
            if (err) { log.error(`Error subscribing to topic "${setTopic}": ${err}`); return }
            log.info(`Successfully subscribed to config reply topic "${setTopic}"`)
            done()
          })
        })
        client.on('error', err => {
          log.error(`MQTT error: ${err}`)
        })
        client.on('message', (topic, message) => {
          if (topic === setTopic) {
            const request = JSON.parse(message)
            const reply = {
              req_id: request.req_id,
              type: 'NETWORK',
              success: true
            }
            client.publish(replyTopic, JSON.stringify(reply), { qos: 2 })
          }
        })
      }) // exec
    }) // get_active_interface
  })

  after(done => {
    client.end(() => { done() })
  })

  it('should get network configuration on /api/v1/network GET', done => {
    chai.request(server).get('/api/v1/network').end((err, res) => {
      should.not.exist(err)
      should.exist(res)
      res.should.have.status(200)
      res.should.json
      res.body.should.be.a('object')
      res.body.should.deep.equal(networkConf)
      done()
    })
  })

  it('should change network configuration on /api/v1/network POST', done => {
    chai.request(server).post('/api/v1/network').send(networkConf).end((err, res) => {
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
