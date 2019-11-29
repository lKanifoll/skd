const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const fs = require('fs')

const rootPath = path.join(__dirname, '../../cert/ca.crt')
const serverPath = path.join(__dirname, '../../cert/server.crt')

router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.CERTIFICATE')
  const certPath = req.query.type === 'root' ? rootPath : serverPath
  log.debug(`Reading certificate from file "${certPath}"`)

  fs.readFile(certPath, (err, data) => {
    if (err) {
      const message = `Error reading certificate file: ${err.message}`
      log.error(message)
      res.status(500).json({ success: false, message })
      return
    }

    log.info(`Sending ${req.query.type} certificate`)
    res.status(200).json({ certificate_file: data.toString(), type: req.query.type })
  })
})

module.exports = router
