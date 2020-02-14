const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const fs = require('fs')
const CertBuilder = require(path.join(__dirname, '../../util/cert-builder'))

router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.CERTIFICATE')

  if (req.query.type === 'root') {
    fs.readFile(path.join(__dirname, '../../cert/ca.crt'), (err, data) => {
      if (err) {
        const message = `Error reading certificate file: ${err.message}`
        log.error(message)
        res.status(500).json({ success: false, message })
        return
      }

      log.info(`Sending ${req.query.type} certificate`)
      res.status(200).json({ certificate_file: data.toString(), type: req.query.type })
    })
  } else {
    log.info(`Sending ${req.query.type} certificate`)
    res.status(200).json({ certificate_file: CertBuilder.certificate, type: req.query.type })
  }
})

module.exports = router
