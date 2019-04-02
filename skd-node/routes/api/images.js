const router = require('express').Router()
const validator = require('validator')
const intel = require('intel')
const path = require('path')
const ImageModel = require(path.join(__dirname, '../../nosql/image'))

router.get('/:uuid', (req, res) => {
  const log = intel.getLogger('REST.API.IMAGES.GET')

  if (!validator.isUUID(req.params.uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(`Error posting new image: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.verbose(`Getting image ${req.params.uuid}`)

  ImageModel.findById(req.params.uuid)
    .then(image => {
      log.debug(`Found image ${req.params.uuid}`)
      res.status(200).json(image.json())
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error posting new image ${req.params.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

/**
 * Add new image
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.IMAGES.POST')

  if (!validator.isUUID(req.body.uuid)) {
    const message = `${req.body.uuid} is not a valid UUID`
    log.error(`Error posting new image: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  log.debug(`Posting new image ${req.body.uuid} of size ${req.body.image_data.length}`)

  const image = new ImageModel(req.body)
  image.create()
    .then(() => {
      log.info(`Successfully added new image ${req.body.uuid} of size ${req.body.image_data.length}`)
      res.status(201).json({ success: true, message: 'OK' })
    })
    .catch(err => {
      err.status = err.status || 500
      log.error(`Error posting new image ${req.body.uuid}: ${err.message}`)
      res.status(err.status).json({ success: false, message: err.message })
    })
})

router.put('/:uuid', (req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented' })
})

router.delete('/:uuid', (req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented' })
})

module.exports = router
