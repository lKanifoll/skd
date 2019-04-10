const router = require('express').Router()
const network = require('network')
const dns = require('dns')
const intel = require('intel')
const genUuid = require('uuid/v1')
const { exec } = require('child_process')
const path = require('path')
const configurator = require(path.join(__dirname, '../../util/configurator'))

const log = intel.getLogger('REST.API.NETWORK')

/**
 * Get network configuration
 */
router.get('/', (_req, res) => {
  network.get_active_interface((err, iface) => {
    if (err) { res.status(500).json({ success: false, message: err.message }); return}
    const servers = dns.getServers()
    const ret = {
      dhcp: false,
      address: iface.ip_address,
      netmask: iface.netmask,
      gateway: iface.gateway_ip,
      mac_address: iface.mac_address,
      dns1: servers[0] || '0.0.0.0',
      dns2: servers[1] || '0.0.0.0',
    }

    exec(`ip -4 address show dev ${iface.name} dynamic`, (err, stdout, stderr) => {
      if (err) {
        log.error(`Error getting DHCP flag: ${err.message}, stderr: ${stderr}`)
        res.status(500).json({ success: false, message: `Error getting interface DHCP flag` })
        return
      }

      if (stdout.length) { ret.dhcp = true }
      res.status(200).json(ret)
    })
  })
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
