const router = require('express').Router()
const intel = require('intel')
const { v1: genUuid } = require('uuid')
const { exec } = require('child_process')
const path = require('path')
const config = require('config')
const fs = require('fs')
const os = require('os')
const configurator = require(path.join(__dirname, '../../util/configurator'))

const log = intel.getLogger('REST.API.NETWORK')

/**
 * Get network configuration
 */
router.get('/', (_req, res) => {
  log.verbose(`Getting network configuration`)

  const list = os.networkInterfaces()
  log.verbose(`Got network interfaces: ${JSON.stringify(list)}`)

  const iface = Object.keys(list).find(name => name === config.network_iface_name)
  let eth0 = iface ? list[iface].find(data => data.family === 'IPv4' && data.address.indexOf('169.254.') !== 0) : null
  // Link local ?
  if (!eth0 && iface) {
    eth0 = list[iface].find(data => data.family === 'IPv4')
  }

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

      const ret = {
        dhcp: false,
        address: eth0.address,
        netmask: eth0.netmask,
        gateway: eth0.gateway,
        mac_address: eth0.mac,
        dns1: servers[0],
        dns2: servers[1],
      }

      // Check static
      exec(`ip -4 a l permanent dev ${iface} scope global`, (err, stdout, stderr) => {
        if (err) {
          log.error(`Error getting static address: ${err.message}, stderr: ${stderr}`)
          res.status(500).json({ success: false, message: `Error getting static address` })
          return
        }

        ret.dhcp = !stdout.length
        res.status(200).json(ret)
      }) // exec
    }) // readFile
  }) // exec default gateway
})

/**
 * Set network configuration
 */
router.post('/', (req, res) => {
  log.info(`Setting new newtwork configuration: ${JSON.stringify(req.body)}`)
  const id = genUuid()

  const timer = setTimeout(() => {
    log.error(`Error setting new network configuration: Timeout expired`)
    configurator.removeHandler(id)
    res.status(500).json({ success: false, message: 'Internal opertation timeout expired' })
  }, 10000)

  configurator.addHandler(id, reply => {
    clearTimeout(timer)
    if (reply.success) {
      process.emit('UpdateCert')
      log.info(`New network configuration has been successfully set`)
      res.status(200).json({ success: true, message: 'OK' })
    } else {
      log.error(`Error setting network configuration: ${reply.message}`)
      res.status(500).json({ success: false, message: reply.message })
    }

    configurator.removeHandler(id)
  })

  const request = {
    req_id: id,
    type: 'NETWORK',
    dns: []
  }
  if (req.body.dns1) { request.dns.push(req.body.dns1); delete req.body.dns1 }
  if (req.body.dns2) { request.dns.push(req.body.dns2); delete req.body.dns2 }

  if (req.body.dhcp) {
    request.dhcp = true
    delete request.dns
  } else {
    Object.keys(req.body).forEach(key => request[key] = req.body[key])
  }

  configurator.sendRequest(request)
})

module.exports = router
