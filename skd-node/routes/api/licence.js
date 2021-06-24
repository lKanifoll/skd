const router = require('express').Router()
const path = require('path')
const intel = require('intel')
const upload = require('multer')()
const { v1: genUuid } = require('uuid')
const configurator = require(path.join(__dirname, '../../util/configurator'))

router.post('/', upload.single('licence'), (req, res) => {
  const log = intel.getLogger('REST.API.LICENCE.POST')

  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No licence file specified' })
  }

  log.info(`Got licence file of size ${req.file.size}, sending it to HAL`)

  let licence = null
  try {
    licence = JSON.parse(req.file.buffer)
  } catch (err) {
    log.error(`Error parsing licence file: ${err.message}`)
    return res.status(400).json({ success: false, message: 'Bad licence file format' })
  }

  const id = genUuid()
  const timer = setTimeout(() => {
    configurator.removeHandler(id)
    res.status(500).json({ success: false, message: 'HAL response timeout reached' })
  }, 10000)

  const handler = reply => {
    configurator.removeHandler(id)
    clearTimeout(timer)
    if (reply.type === 'LICENCE UPGRADED') {
      res.status(200).json({ success: true, message: 'OK' })
    } else {
      res.status(400).json({ success: false, message: 'Bad licence' })
    }
  }

  configurator.addHandler(id, handler)
  configurator.upgradeLicence(id, licence)
})

module.exports = router
