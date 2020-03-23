const router = require('express').Router()
const config = require('config')
const path = require('path')
const CaptchaChecker = require(path.join(__dirname, '../../util/captcha-checker'))

router.get('/', (_req, res) => {
  if (!config.basic_licence) {
    return res.status(404).json({ success: false, message: 'Enterprise version does not need captcha' })
  }

  res.status(200).json(CaptchaChecker.generateCaptchaData())
})

module.exports = router
