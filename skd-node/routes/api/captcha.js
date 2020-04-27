const router = require('express').Router()
const path = require('path')
const CaptchaChecker = require(path.join(__dirname, '../../util/captcha-checker'))
const configurator = require(path.join(__dirname, '../../util/configurator'))

router.get('/', (_req, res) => {
  if (!configurator.is_basic_licence) {
    return res.status(404).json({ success: false, message: 'Enterprise version does not need captcha' })
  }

  res.status(200).json(CaptchaChecker.generateCaptchaData())
})

module.exports = router
