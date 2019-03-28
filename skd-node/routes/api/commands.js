const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const Swagger = require(path.join(__dirname, '../../util/swagger-generator'))

router.post('/:command', (req, res) => {
  const log = intel.getLogger('REST.API.COMMANDS.POST')

  log.info(`Got command ${JSON.stringify(req.params.command)}`)
  res.status(200).json({ success: false, message: 'OK' })

  if (req.params.command === 'APPLY STAFF PROPERTIES') {
    Swagger.generateStaff().then(() => {
      process.emit('CloseSkd')
    })
  }
})

module.exports = router
