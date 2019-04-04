const router = require('express').Router()
const network = require('network')
const dns = require('dns')

/**
 * Get network configuration
 */
router.get('/', (_req, res) => {
  network.get_active_interface((err, iface) => {
    if (err) { res.status(500).json({ success: false, message: err }); return}
    const servers = dns.getServers()
    const ret = {
      dhcp: true,
      address: iface.ip_address,
      netmask: iface.netmask,
      gateway: iface.gateway_ip,
      mac_address: iface.mac_address,
      dns1: servers[0] || '0.0.0.0',
      dns2: servers[1] || '0.0.0.0',
    }
    res.status(200).json(ret)
  })
})

/**
 * Set network configuration
 * @type {Boolean}
 */
router.post('/', (req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented' })
})

module.exports = router
