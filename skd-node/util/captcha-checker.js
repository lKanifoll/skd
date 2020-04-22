const svgCaptcha = require('svg-captcha')
const jwt = require('jsonwebtoken')
const { DateTime } = require('luxon')
const intel = require('intel')
const path = require('path')
const configurator = require(path.join(__dirname, '../util/configurator'))

const log = intel.getLogger('REST.CAPTCHA')

let ID = 0
const KEYS = {}

class CaptchaChecker {

  static get check_middleware() {
    if (!configurator.is_basic_licence) { return (_req, _res, next) => next() }

    return (req, res, next) => {
      if (CaptchaChecker.check(req.body.captcha_solve, req.body.captcha_token)) {
        next()
      } else {
        res.status(406).json({ success: false, message: 'Bad captcha' })
      }
    }
  }

  static generateCaptchaData() {
    const captcha = svgCaptcha.create({ size: 6, noise: 6, color: false, charPreset: '0123456789' })

    const cap_id = ID.toString()
    const expire = DateTime.utc().plus({ seconds: 20 })
    const token = jwt.sign({ cap_id, exp: expire.toSeconds() }, 'chaosphere')

    KEYS[cap_id] = { text: captcha.text, expire: expire.toMillis() }
    ++ID

    const buff = Buffer.from(captcha.data)

    return { captcha: buff.toString('base64'), token }
  }

  static check(captchaSolve, token) {
    let decoded
    try {
      decoded = jwt.verify(token, 'chaosphere')
    } catch (err) {
      log.error(`Captcha token is not valid (${token}): ${err.message}`)
      return false
    }

    const saved = KEYS[decoded.cap_id]
    return saved && saved.text === captchaSolve
  }

  static clearExpired() {
    Object.keys(KEYS).forEach(key => {
      if (KEYS[key].expire < Date.now()) { delete KEYS[key] }
    })
  }
}

const TIMER = setInterval(() => CaptchaChecker.clearExpired(), 20000)
process.on('SkdClose', () => clearInterval(TIMER))

module.exports = CaptchaChecker
