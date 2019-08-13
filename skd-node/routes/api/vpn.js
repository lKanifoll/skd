const router = require('express').Router()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const dataSyncMaster = require(path.join(__dirname, '../../util/data-sync-master'))
const dataSyncSlave = require(path.join(__dirname, '../../util/data-sync-slave'))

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
  res.status(200).json({
    stage: dataSyncMaster.stage,
    controller: dataSyncMaster.slave_serial,
    error: dataSyncMaster.last_error
  })
})

router.get('/slave/status', (_req, res) => {
  res.status(200).json({
    stage: dataSyncSlave.stage,
    error: dataSyncSlave.last_error,
    controller: dataSyncSlave.master_serial
  })
})

router.post('/master/sync/:serial/start', (req, res) => {
  if (req.params.serial === config.serial) {
    const message = `Synchronization makes scence only with another controller`
    log.error(message)
    res.status(400).json({ success: false, message })
    return
  }

  if (dataSyncMaster.stage !== 'STOPPED') {
    log.error(`Error starting master synchronization: already in progress`)
    res.status(409).json({ success: false, message: 'Synchronization is already in progress' })
    return
  }

  log.info(`Starting synchronization with ${req.params.serial}`)
  dataSyncMaster.start(req.params.serial)
  res.status(200).json({ success: true, message: 'OK' })
})

router.post('/master/sync/:serial/stop', (req, res) => {
  log.info(`Stopping sync with ${req.params.serial}`)
  dataSyncMaster.stop()
  res.status(200).json({ success: true, message: 'OK' })
})

router.post('/slave/sync/start', (_req, res) => {
  if (dataSyncSlave.stage !== 'STOPPED') {
    log.error(`Error starting slave synchronization: already in progress`)
    res.status(409).json({ success: false, message: 'Synchronization is already in progress' })
    return
  }

  log.info(`Starting receiving synchronization`)
  dataSyncSlave.start()
  res.status(200).json({ success: true, message: 'OK' })
})

router.post('/slave/sync/stop', (_req, res) => {
  dataSyncSlave.stop()
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
