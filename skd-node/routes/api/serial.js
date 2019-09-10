const router = require('express').Router()
const config = require('config')

router.get('/', (_req, res) => {
  res.status(200).send(config.serial)
})

module.exports = router
