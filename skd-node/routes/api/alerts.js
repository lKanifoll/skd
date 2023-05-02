const express = require('express')
const intel = require('intel')
const AlertsModel = require('../../nosql/alerts-event')

const router = express.Router()

/**
 * Get all alerts
 */
router.get('/', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.GET')

    AlertsModel.getAlerts()
        .then(data => res.status(200).json(data))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Getting alerts`)
})

/**
 * Delete all alerts
 */
router.delete('/', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.DELETE')

    const user = req.user

    AlertsModel.deleteAllAlerts(user)
        .then(data => res.status(200).json(data))
        .catch(err => res.status(200).json(err.message))

    log.verbose(`All alerts have been deleted`)
})

/**
 * Get sorted alerts
 */
router.get('/sortByAccessPoint', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.SORT.GET')

    AlertsModel.getSortedAlerts()
        .then(data => res.status(200).json(data))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Getting sorted alerts`)
})

/**
 * Delete alert by UUID
 */
router.delete('/:uuid', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.UUID.DELETE')

    const data = {
        uuid: req.params.uuid,
        alert: req.body.alert,
        user: req.user,
        reason: 'Принятие тревоги'
    }

    AlertsModel.deleteAlert(data)
        .then(data => res.status(200).json({
            "success": true,
            "message": data
        }))
        .catch(err => res.status(200).json(err.message))

    log.verbose(`Deleting alert with uuid:${req.params.uuid}`)
})

/**
 * Get alerts count
 */
router.get('/count', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.COUNT.GET')

    AlertsModel.count()
        .then(data => res.status(200).json(data))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Getting alerts count`)
})


/**
 * Get access points with alerts
 */
router.get('/access_points', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.ACCESS_POINTS.GET')

    AlertsModel.getAccessPoints()
        .then(data => res.status(200).json(data))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Getting access points with alerts`)
})

/**
 * Get alerts of access point
 */
router.get('/access_points/:uuid', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.ACCESS_POINTS.UUID.GET')

    const uuid = req.params.uuid

    AlertsModel.getAlertsOfAccessPoint(uuid)
        .then(data => res.status(200).json(data))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Getting alert of access point with uuid:${uuid}`)
})

/**
 * Delete alerts of access point
 */
router.delete('/access_points/:uuid', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.ACCESS_POINTS.UUID.DELETE')

    const data = {
        uuid: req.params.uuid,
        alert: req.body.data,
        user: req.user,
        reason: 'Принятие тревоги'
    }

    AlertsModel.deleteAccessPointAlerts(data)
        .then(data => res.status(200).json({
            "success": true,
            "message": data
        }))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Deleting alert of access point with uuid:${req.params.uuid}`)
})

/**
 * Get alerts count of access point
 */
router.get('/access_points/:uuid/count', (req, res) => {
    const log = intel.getLogger('REST.API.ALERTS.ACCESS_POINTS.UUID.COUNT.GET')

    const uuid = req.params.uuid

    AlertsModel.count(uuid)
        .then(data => res.status(200).json(data))
        .catch(err => res.status(400).json(err.message))

    log.verbose(`Getting count alerts of access point with uuid:${uuid}`)
})

module.exports = router
