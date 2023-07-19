const express = require('express')
const intel = require('intel')
const router = express.Router()
const SKDModule = require("../../nosql/skd-module")

router.get('/', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES_LIST.GET')
  log.info('Getting SKD Modules')
  try {
    const modules = await SKDModule.readAll()
    res.status(200).json(modules)
  } catch (err) {
    log.error('Error getting SKD Modules:', err)
    res.status(500).json({ success: false, message: err.message })
  }
})

router.post('/', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.POST')
  log.info('Creating new SKD Module')
  const { name, description, access_point_type, id, version, access_point, flow } = req.body.module
  const module = new SKDModule({ id, name, description, access_point_type, version, access_point, flow })

  try {
    await module.create()
    res.status(200).json({ success: true, message: 'Module created successfully' })
  } catch (err) {
    log.error('Error creating new SKD Module:', err)
    res.status(500).json({ success: false, message: err.message })
  }
})

router.delete('/:module_id', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.DELETE')
  log.info('Deleting SKD Module')
  const { module_id } = req.params
  try {
    const module = await SKDModule.findById(module_id)
    if (module === null) {
      log.error('Error deleting SKD Module:', 'Module not exists')
      return res.status(500).json({ success: false, message: 'Module not exists' })
    }
    await module.delete()
    res.status(200).json({ success: true, message: 'Module deleted successfully' })
  } catch (err) {
    log.error('Error deleting SKD Module:', err)
    res.status(500).json({ success: false, message: err.message })
  }
})


module.exports = router