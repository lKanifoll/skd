const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const SwaggerGenerator = require(path.join(__dirname, '../../util/swagger-generator'))

router.post('/:command', (req, res) => {
  const log = intel.getLogger('REST.API.COMMANDS.POST')

  log.info(`Got command ${JSON.stringify(req.params.command)}`)
  res.status(200).json({ success: false, message: 'OK' })

  if (req.params.command === 'APPLY STAFF PROPERTIES') {
    SwaggerGenerator.generateStaff()
      .then(() => {
        log.info('Emitting close')
        process.emit('CloseSkd')
      })
      .catch(err => {
        log.error(`Error generating staff: ${err.message}`)
      })
  }
})

module.exports = router
