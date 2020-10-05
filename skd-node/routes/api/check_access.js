const router = require('express').Router()
const intel = require('intel')
const config = require('config')
const path = require('path')
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))

const log = intel.getLogger('REST.API.REQUEST_ACCESS')
const db = dbManager.createConnection(config.redisMain, log)

router.post('/', (req, res) => {
  // Check user and access point for existence
//tmp_access points and schedulers, and zone control


  db.exists('access_point:' + req.body.access_point_uuid, 'staff:' + req.body.user_uuid, (err, result) => {
    if (err) { return res.status(500).json({ success: false, message: 'Error checking user and access point: ' + err.message }) }
    if (result < 2) { return res.status(404).json({ success: false, message: 'User or access point does not exist' }) }
    res.status(200).json({ success: true, message: 'OK' })
  })
})

module.exports = router
