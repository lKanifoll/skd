const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const ApbExportConfigModel = require(path.join(__dirname, '../../nosql/apb-export-config'))

/**
 * Get all eport configurations
 */
router.get('/configs/', (_req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT_CONFIG.GET')

  ApbExportConfigModel.readAll()
    .then(configs => {
      res.status(200).json(configs.map(config => config.json()))
    })
    .catch(err => {
      log.error(`Error reading apb configs: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Get configuration by UUID
 */
router.get('/configs/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT_CONFIG.GET')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message })
    return
  }

  ApbExportConfigModel.findById(uuid)
    .then(config => {
      if (config) { res.status(200).json(config.json()) }
      else { res.status(404).json({ success: false, messsage: `Apb export configuration ${req.params.uuid} does not exist` }) }
    })
    .catch(err => {
      log.error(`Error reading apb export config: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Delete configuration by UUID
 */
router.post('/configs', (req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT_CONFIG')

  if (!validator.isUUID(req.body.uuid)) {
    const message = `${req.body.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message })
    return
  }

  req.body.uuid = req.body.uuid.toLowerCase()
  const config = new ApbExportConfigModel(req.body)
  config.create()
    .then(() => res.status(201).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error creating new apb export configuration: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

router.put('/configs/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT_CONFIG.PUT')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `Bad UUID: ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }
  req.body.uuid = uuid

  ApbExportConfigModel.findById(uuid)
    .then(config => {
      if (!config) { throw new RequestError(404, `Zones control export configuration ${uuid} does not exist`) }
      return config.update(req.body)
    })
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error updating export config: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

router.delete('/configs/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT_CONFIG.DELETE')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `Bad UUID: ${req.params.uuid}`
    log.error(message)
    res.status(400).json({ success: false, message: message })
    return
  }

  ApbExportConfigModel.deleteById(uuid)
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error deleting APB export configuration ${uuid}: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

router.get('/apb_export/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT.GET')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message })
    return
  }

  log.debug(`Starting APB export with config ${req.params.uuid}`)
})

module.exports = router
