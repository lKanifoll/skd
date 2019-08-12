const router = require('express').Router()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const dataSyncMaster = require(path.join(__dirname, '../../util/data-sync-master'))

const log = intel.getLogger('REST.API.VPN')
const db = redis.createClient(config.redis_replica_queue)
db.on('error', err => log.error(`Redis error: ${err}`))

router.get('/members', (_req, res) => {
  db.lrange('vpn_members', 0, -1, (err, results) => {
    if (err) {
      const message = `Error reading vpn_members from db: ${err}`
      log.error(message)
      res.status(500).json({ success: false, message })
    } else {
      results.push(config.serial)
      res.status(200).json({ vpn_members: results, self: config.serial })
    }
  })
})

router.get('/master/status', (_req, res) => {
  res.status(200).json({ stage: dataSyncMaster.stage, controller: dataSyncMaster.slave_serial })
})

router.get('/slave/status', (_req, res) => {
  res.status(200).json({ stage: 'SYNC_END' })
})

router.post('/sync/:serial', (req, res) => {
  if (req.params.serial === config.serial) {
    const message = `Synchronization makes scence only with another controller`
    log.error(message)
    res.status(409).json({ success: false, message })
    return
  }

  log.info(`Starting synchronization with ${req.params.serial}`)
  // if (dataSyncMaster.stage !== 'SYNC_END')
  dataSyncMaster.start(req.params.serial)
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
