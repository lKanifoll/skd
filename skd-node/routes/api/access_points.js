const router = require('express').Router()
const intel = require('intel')
const validator = require('validator')
const path = require('path')

const AccessPointModel = require(path.json(__dirname, '../../nosql/access-point'))

/**
 * Get all access points in system
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('SERVER.API.ACCESS_POINT.GET')

  AccessPointModel.readAll()
    .then(points => {
      res.status(200).json(points.map(point => { return point.json() }))
    })
    .catch(err => {
      log.error(`Error reading access points data from db: ${err}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get specified access point
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`SERVER.API.ACCESS_POINT.GET.${req.params.uuid}`)

  if (!validator.isUUID(req.params.uuid)) {
    const message = `Invalid UUID ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  AccessPointModel.findById(req.params.uuid)
    .then(point => {
      if (point) {
        res.status(200).json(point.json())
      } else {
        res.status(404).json({ success: false, message: `Access point with UUID ${req.params.uuid} does not exist` })
      }
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Add new access point
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('SERVER.API.ACCESS_POINT.POST')

  const point = new AccessPointModel(req.body)
  point.record()
    .then(() => {
      log.info(`Successfully added new access point ${JSON.stringify(point.json())}`)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error posting new access_point: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Modify access point
 */
router.put('/:uuid', (_req, res) => {
  const log = intel.getLogger('SERVER.API.ACCESS_POINT.PUT')

  log.error('Not implemented')
  res.status(501).json({ success: false, message: 'Not implemented'})
})

module.exports = router
