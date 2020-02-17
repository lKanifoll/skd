/**
 * AuthCheck module
 * @module util/auth-check
 * @see AuthCheck
 * @see AuthUserModel
 */

const passport = require('passport')

let adminCheck
let managerCheck
let userCheck

function rank(role) {
  switch (role) {
    case 'admin' : return 3
    case 'manager' : return 2
    case 'user' : return 1
    default: return 0
  }
}

/**
 * @class AuthCheck represents authorization user privilege checker
 * @alias AuthCheck
 */
class AuthCheck {
  /** @type {function} */
  static get admin_check() { return adminCheck }

  /** @type {function} */
  static get manager_check() { return managerCheck }

  /** @type {function} */
  static get user_check() { return userCheck }

  /**
   * Generate role checking function
   * @param  {string} role - authorization user role
   * @return {function}      role checker function
   */
  static generateRoleCheck(role) {
    return (req, res, next) => {
      passport.authenticate('jwt', { session: false }, (err, user) => {
        if (err) { res.status(err.status || 500).json({ success: false, messsage: err.message }); return }
        if (!user) { res.status(401).json({ success: false, message: 'Unauthorized' }); return }

        if (req.method !== 'GET' && rank(user.role) < rank(role)) {
          res.status(403).json({ success: false, message: 'Forbidden' })
          return
        }

        if ((user.role === 'user') && req.method !== 'GET') {
          res.status(403).json({ success: false, message: 'Forbidden' })
          return
        }

        req.user = user
        next()
      })(req, res, next)
    }
  }
}

if (process.env.NODE_ENV === 'test') {
  const def = (req, _res, next) => { req.user = { login: 'test-user', role: 'admin' }; next() }
  adminCheck = def
  managerCheck = def
  userCheck = def
} else {
  adminCheck = AuthCheck.generateRoleCheck('admin')
  managerCheck = AuthCheck.generateRoleCheck('manager')
  userCheck = AuthCheck.generateRoleCheck('user')
}


module.exports = AuthCheck
