const router = require('express').Router()
const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const dataSyncMaster = require(path.join(__dirname, '../../util/data-sync-master'))
const dataSyncSlave = require(path.join(__dirname, '../../util/data-sync-slave'))
const replicator = require(path.join(__dirname, '../../util/replicator'))
const pinger = require(path.join(__dirname, '../../util/pinger'))

const log = intel.getLogger('REST.API.VPN')
const db = redis.createClient(config.redis_replica_queue)
db.on('error', err => log.critical(`Redis error: ${err}`))

/**
 * Get VPN members list
 */
router.get('/members', (_req, res) => {
  let serials = []
  let p2p = {}

  const multi = db.multi()
  multi.lrange('vpn_members', 0, -1, (err, res) => {
    if (err) { return log.error(`Error reading vpn members: ${err}`) }
    serials = res
    serials.push(config.serial)
  })
  multi.select(config.redis_private.db)
  multi.hgetall('p2p-config', (err, res) => {
    if (err) { return log.error(`Error reading p2p config from db: ${err}`) }
    p2p = res
    if (!p2p) {
      const dummy = {}
      dummy[config.serial + '_'] = JSON.stringify({ Address: '0.0.0.0' })
      p2p = dummy
    }
  })
  multi.select(config.redis_replica_queue.db)

  multi.exec(err => {
    if (err) {
      const message = `Error getting vpn members from db: ${err}`
      log.error(message)
      res.status(500).json({ success: false, message })
      return
    }

    const ret = []
    try {
      Object.keys(p2p).forEach(key => {
        const serial = key.split('_', 1)[0]
        if (!serials.find(item => item === serial)) { return } // Not in VPN members list

        const data = JSON.parse(p2p[key])
        ret.push({ serial, address: data.Address, online: pinger.isAvailable(serial) || config.serial == serial })
      })

      // Add VPN members that are not present in p2p list
      serials.forEach(serial => {
        if (!ret.find(member => member.serial == serial)) {
          ret.push({ serial, address: '', online: pinger.isAvailable(serial) })
        }
      })

      res.status(200).json({ vpn_members: ret, self: config.serial })
    } catch (err) {
      const message = `Error parsing p2p config db: ${err.message}`
      log.error(message)
      res.status(500).json({ success: false, message })
    }
  })
})

/**
 * Get sync master status
 */
router.get('/master/status', (_req, res) => {
  const ret = {
    queue: dataSyncMaster.sync_queue,
    stage: dataSyncMaster.stage,
    controller: dataSyncMaster.slave_serial,
    error: dataSyncMaster.last_error,
    progress: dataSyncMaster.progress
  }
  if (dataSyncMaster.sync_end_ts) {
    ret.last_sync_end_timestamp_ms = dataSyncMaster.sync_end_ts
  }

  res.status(200).json(ret)
})

/**
 * Get sync slave status
 */
router.get('/slave/status', (_req, res) => {
  const ret = {
    stage: dataSyncSlave.stage,
    error: dataSyncSlave.last_error,
    controller: dataSyncSlave.master_serial,
    progress: dataSyncSlave.progress
  }
  if (dataSyncSlave.sync_end_ts) {
    ret.last_sync_end_timestamp_ms = dataSyncSlave.sync_end_ts
  }

  res.status(200).json(ret)
})


/**
 * Queue syncing with controller
 */
router.post('/master/sync/:serial/queue', (req, res) => {
  if (req.params.serial === config.serial) {
    const message = `Synchronization makes scence only with another controller`
    log.error(message)
    res.status(400).json({ success: false, message })
    return
  }

  if (!replicator.vpn_members.find(member => member !== req.params.serial)) {
    const message = `${req.params.serial} is not in cluster`
    log.error(`Error syncing: ${message}`)
    res.status(400).json({ success: false, message })
    return
  }

  log.info(`Adding ${req.params.serial} to sync queue`)
  dataSyncMaster.queueControllerSync(req.params.serial)
  res.status(200).json({ success: true, message: 'OK' })
})

/**
 * Stop syncing with controller
 */
router.post('/master/sync/stop', (_req, res) => {
  log.info(`Stopping syncing`)
  dataSyncMaster.stop()
  res.status(200).json({ success: true, message: 'OK' })
})

/**
 * Stop syncing with controller
 */
router.post('/master/sync/:serial/dequeue', (req, res) => {
  log.info(`Removing ${req.params.serial} from sync queue`)
  dataSyncMaster.dequeueControllerSync(req.params.serial)
  res.status(200).json({ success: true, message: 'OK' })
})

/**
 * Stop getting synchroinzation data
 */
router.post('/slave/sync/stop', (_req, res) => {
  dataSyncSlave.stop()
  res.status(200).json({ success: true, message: 'OK' })
})

/**
 * Delete controller from vpn members
 */
router.delete('/:serial', (req, res) => {
  if (dataSyncSlave.stage !== 'STOPPED' || dataSyncMaster.stage !== 'STOPPED') {
    log.error(`Can't delete vpn member during synchronization`)
    return res.status(409).json({ success: false, message: 'Deleting during synchronization not allowed' })
  }

  db.lrange('vpn_members', 0, -1, (err, results) => {
    if (err) {
      const message = `Error reading vpn_members from db: ${err}`
      log.error(message)
      return res.status(500).json({ success: false, message })
    }

    if (results.find(serial => serial === req.params.serial) === undefined) {
      const message = `Controller ${req.params.serial} is not in cluster`
      log.error(`Error removing controller from cluster: ${message}`)
      return res.status(400).json({ success: false, message })
    }

    replicator.removeReplicationMember(req.params.serial)
    .then(() => {
      log.info(`Successfully removed VPN member ${req.params.serial}`)
      res.status(200).json({ vpn_members: results, self: config.serial })
    })
    .catch(err => {
      log.error(`Error removing VPN member: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
  })
})

module.exports = router
