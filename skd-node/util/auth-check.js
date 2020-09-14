/**
 * AuthCheck module
 * @module util/auth-check
 * @see AuthCheck
 * @see AuthUserModel
 */

const passport = require('passport')

const managerRights = [
  '/api/v1/cards',
  '/api/v1/staff',
  '/api/v1/access_points',
  '/api/v1/access_profiles',
  '/api/v1/audit_events',
  '/api/v1/access_events',
  '/api/v1/notification_events/error_codes',
  '/api/v1/notification_events',
  '/api/v1/schedules',
  '/api/v1/info',
  '/api/v1/directories',
  '/api/v1/staff_properties',
  '/api/v1/commands',
  '/api/v1/images',
  '/api/v1/certificate',
  '/api/v1/tt_export',
  '/api/v1/tt_report',
  '/sse'
]

const installerRights = [
  '/api/v1/access_points',
  '/api/v1/access_points_automations',
  '/api/v1/certificate',
  '/api/v1/commands',
  '/api/v1/controller_search',
  '/api/v1/date_time',
  '/api/v1/device_search',
  '/api/v1/devices',
  '/api/v1/firmware_update',
  '/api/v1/info',
  '/api/v1/licence',
  '/api/v1/network',
  '/api/v1/onvif',
  '/api/v1/osdp_update',
  '/api/v1/osdp',
  '/api/v1/r3',
  '/api/v1/share_vpn',
  '/api/v1/vpn'
]

const roles = {
  'admin' : -1,
  'manager' : managerRights,
  'installer' : installerRights,
  'user' : -2
}

const functor = []
functor[true] = (req, res, next) => {//test function
  passport.authenticate('jwt', { session: false }, (err, user) => {
    if (err) { res.status(err.status || 500).json({ success: false, message: err.message }); return }
    user = { login: 'test-user', role: process.env.USER_ROLE }

    if (process.env.USER_ROLE) {
      if (!user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return }

      if (
        (user.role === 'installer' && roles[user.role].indexOf(req.baseUrl) === -1) ||
        (typeof roles[user.role] !== 'number' && req.method !== 'GET' && roles[user.role].indexOf(req.baseUrl) === -1) ||
        (user.role === 'user' && req.method !== 'GET')
      ) {
        res.status(403).json({success: false, message: 'Forbidden'})
        return
      }
    }

    req.user = user
    next()
  })(req, res, next)
}
functor[false] = (req, res, next) => {//real function
  passport.authenticate('jwt', { session: false }, (err, user) => {
    if (err) { res.status(err.status || 500).json({ success: false, message: err.message }); return }
    if (!user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return }

    if (
      (user.role === 'installer' && roles[user.role].indexOf(req.baseUrl) === -1) ||
      (typeof roles[user.role] !== 'number' && req.method !== 'GET' && roles[user.role].indexOf(req.baseUrl) === -1) ||
      (user.role === 'user' && req.method !== 'GET')
    ) {
      res.status(403).json({success: false, message: 'Forbidden'})
      return
    }

    req.user = user
    next()
  })(req, res, next)
}

/**
 * @class AuthCheck represents authorization user privilege checker
 * @alias AuthCheck
 */
class AuthCheck {
  /**
   * Generate role checking function
   * @return {function}      role checker function
   */
  static get checkFunc() {
    return functor[process.env.NODE_ENV === 'test']
  }

  static get roles() { return roles }
}

module.exports = AuthCheck