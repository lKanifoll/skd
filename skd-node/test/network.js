process.env.NODE_ENV = 'test'

const chai = require('chai')
const chaiHttp = require('chai-http')
const path = require('path')
const server = require(path.join(__dirname, '../server'))
const intel = require('intel')
const mqtt = require('mqtt')
const config = require('config')
const { exec } = require('child_process')
const os = require('os')

const should = chai.should()
chai.use(chaiHttp)

const log = intel.getLogger('TEST.NETWORK')
const setTopic = '/' + config.serial + config.config_set_topic
const replyTopic = '/' + config.serial + config.config_reply_topic
let networkConf = {}
let client = null

describe('network', () => {
  before(done => {
    const list = os.networkInterfaces()
    log.verbose(`Got network interfaces: ${JSON.stringify(list)}`)

    const iface = Object.keys(list).find(name => name === config.network_iface_name)
    let eth0 = iface ? list[iface].find(data => data.family === 'IPv4' && data.address.indexOf('169.254.') !== 0) : null
    // Link local ?
    eth0 = eth0 ? eth0 : list[iface].find(data => data.family === 'IPv4')

    if (!eth0) {
      const message = 'No active interfaces found'
      log.error(message)
      res.status(500).json({ success: false, message })
      return
    }

    // Get default gateway
    exec(`ip -4 route show default dev ${iface}`, (err, stdout, stderr) => {
      if (err) {
        log.error(`Error getting default gateway address: ${err.message}, stderr: ${stderr}`)
        res.status(500).json({ success: false, message: `Error getting static address` })
        return
      }

      eth0.gateway = ''
      if (stdout) {
        log.debug(`Got default gateway config: ${stdout}`)
        const data = stdout.split(' ')
        if (data[0] === 'default' && data[1] === 'via' && data[2]) {
          eth0.gateway = data[2]
        }
      }

      fs.readFile('/etc/resolv.conf', (err, buff) => {
        if (err) {
          const message = `Error getting DNS servers: ${err.message}`
          log.error(message)
          res.status(500).json({ success: false, message: message})
          return
        }

        const servers = []
        buff.toString().split('\n').forEach(str => {
          if (str.charAt(0) === '#') { return } // skip comments

          const idx = str.indexOf('nameserver')
          if (idx !== -1) {
            servers.push(str.substr(idx + 11).trim())
          }
        })

        networkConf = {
          dhcp: false,
          address: eth0.address,
          netmask: eth0.netmask,
          gateway: eth0.gateway,
          mac_address: eth0.mac,
          dns1: servers[0],
          dns2: servers[1]
        }

        // Check static
        exec(`ip -4 a l permanent dev ${iface} scope global`, (err, stdout, stderr) => {
          if (err) {
            log.error(`Error getting static address: ${err.message}, stderr: ${stderr}`)
            res.status(500).json({ success: false, message: `Error getting static address` })
            return
          }

          networkConf.dhcp = !stdout.length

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
      }) // readFile
    }) // exec default gateway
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
