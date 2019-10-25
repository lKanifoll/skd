const router = require('express').Router()
const network = require('network')
const intel = require('intel')
const genUuid = require('uuid/v1')
const { exec } = require('child_process')
const path = require('path')
const config = require('config')
const fs = require('fs')
const configurator = require(path.join(__dirname, '../../util/configurator'))

const log = intel.getLogger('REST.API.NETWORK')

/**
 * Get network configuration
 */
router.get('/', (_req, res) => {
  log.verbose(`Getting network configuration`)

  network.get_interfaces_list((err, list) => {
    if (err) {
      const message = `Error getting interfaces list: ${err.message}`
      log.error(message)
      res.status(500).json({ success: false, message })
      return
    }

    let eth0 = list.find(iface => iface.name === config.network_iface_name)
    if (!eth0) {
      const message = 'No active interfaces found'
      log.error(message)
      res.status(500).json({ success: false, message })
      return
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
        address: eth0.ip_address,
        netmask: eth0.netmask,
        gateway: eth0.gateway_ip,
        mac_address: eth0.mac_address,
        dns1: servers[0],
        dns2: servers[1],
      }

      exec(`ip -4 address show dev ${eth0.name} dynamic`, (err, stdout, stderr) => {
        if (err) {
          log.error(`Error getting DHCP flag: ${err.message}, stderr: ${stderr}`)
          res.status(500).json({ success: false, message: `Error getting interface DHCP flag` })
          return
        }

        if (stdout.length) {
          ret.dhcp = true
          res.status(200).json(ret)
          return
        }

        exec(`ip -4 address show dev ${eth0.name} link`, (err, stdout, stderr) => {
          if (err) {
            log.error(`Error getting DHCP link flag: ${err.message}, stderr: ${stderr}`)
            res.status(500).json({ success: false, message: `Error getting interface DHCP flag` })
            return
          }

          if (stdout.length) { ret.dhcp = true }
          res.status(200).json(ret)
        }) // exec

      }) // exec
    }) // readFile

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
