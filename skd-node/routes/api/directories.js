const express = require('express')
const intel = require('intel')
const path = require('path')
const DirectoryModel = require(path.join(__dirname, '../../nosql/directory'))
const RequestError = require(path.join(__dirname, '../../util/request-error'))

const router = express.Router()

/**
 * Get all directories
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.DIRECTORIES.GET')

  DirectoryModel.readAll()
    .then(dirs => {
      log.verbose(`Sending ${dirs.length} directories`)
      res.status(200).json(dirs.map(dir => dir.json()))
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get directory by name
 */
router.get('/:name', (req, res) => {
  const log = intel.getLogger(`REST.API.DIRECTORIES.GET.${req.params.name}`)

  DirectoryModel.findByName(req.params.name)
    .then(dir => {
      if (!dir) { throw new RequestError(404, `Direcotry ${req.params.name} does not exist`) }
      log.debug(`Sending directory "${dir.name}"`)
      res.status(200).json(dir.json())
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error getting dictionary ${req.params.name}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Add new directory
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.DIRECTORIES.POST')

  log.debug(`Creating new directory "${req.body.name}"`)
  const dir = new DirectoryModel(req.body)
  dir.create()
  .then(() => {
    log.info(`Successfully created new directory "${req.body.name}"`)
    res.status(201).json({ success: true })
  })
  .catch(err => {
    if (!err.status) { err.status = 500 }
    log.error(`Error creating new directory: ${err.message}`)
    res.status(err.status).json({ success: false, message: err.message })
  })
})

/**
 * Update directory
 */
router.put('/:name', (req, res) => {
  const log = intel.getLogger(`REST.API.DIRECTORIES.PUT.${req.params.name}`)

  log.debug(`Updating directory "${req.params.name}": ${JSON.stringify(req.body)}`)
  DirectoryModel.findByName(req.params.name)
    .then(dir => {
      if (!dir) { throw new RequestError(404, `Directory "${req.params.name}" does not exist`) }
      return dir.update(req.body)
    })
    .then(() => {
      log.debug(`Successfully update directory ${req.params.name}`)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error updating directory "${req.params.name}": ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Delete directory by name
 */
router.delete('/:name', (req, res) => {
  const log = intel.getLogger(`REST.API.DIRECTORIES.DELETE.${req.params.name}`)

  log.debug(`Deleting directory "${req.params.name}"`)
  DirectoryModel.deleteByName(req.params.name)
    .then(() => {
      log.info(`Successfully deleted directory "${req.params.name}"`)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      if (!err.status) { err.status = 500 }
      log.error(`Error deleting directory "${req.params.name}: ${err.message}"`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

module.exports = router
