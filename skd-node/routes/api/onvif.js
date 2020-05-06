const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const onvifHandler = require(path.join(__dirname, '../../util/onvif/onvif-handler'))

router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.ONVIF.GET')

  let config = null
  onvifHandler.constructor.readConfig()
    .then(cfg => {
      config = { ...cfg }
      return onvifHandler.getUser()
    })
    .then(user => {
      config.login = user.login
      res.status(200).json(config)
    })
    .catch(err => {
      log.error(`Error getting ONVIF config: ${err.message}`)
      res.status(err.status || 500).json({ sucess: false, message: err.message })
    })
})

router.put('/', (req, res) => {
  const log = intel.getLogger('REST.API.ONVIF.PUT')

  const config = req.body
  let user = null
  if (config.login && config.password) {
    user = { login: config.login, password: config.password }
  }
  delete config.login
  delete config.password

  onvifHandler.constructor.saveConfig(config)
    .then(() => {
      if (user) {
        return onvifHandler.setUser(user.login, user.password)
      }
    })
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error setting ONVIF config: ${err.message}`)
      res.status(err.status || 500).json({ sucess: false, message: err.message })
    })
})

module.exports = router
