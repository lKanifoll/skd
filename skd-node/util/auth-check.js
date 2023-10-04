/**
 * AuthCheck module
 * @module util/auth-check
 * @see AuthCheck
 * @see AuthUserModel
 */

const StaffModel = require('../nosql/staff')
let passport = require('passport')
const jwt = require('jsonwebtoken');
const CertBuilder = require('../util/cert-builder');

const managerRights = [
  '/api/v1/cards',
  '/api/v1/staff',
  '/api/v1/visitors',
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
  '/api/v1/access_confirmation',
  '/api/v1/tmp_access',
  '/sse'
]

const installerRights = [
  '/sse',
  '/api/v1/access_points',
  '/api/v1/access_points_automations',
  '/api/v1/notification_events/user_defined_notifications',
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
  '/api/v1/vpn',
  '/api/v1/backup',
  '/api/v1/license_plate_recognition'
]

const roles = {
  'manager': managerRights,
  'installer': installerRights,
}

function checkError(user, req, res) {
  if (!user) {
    res.status(401).json({success: false, message: 'Unauthorized'});
    return true
  }
  switch (user.role) {
    case 'user':
      // TODO: ввести нормальные исключения (файл authorization)
      if (
        req.method !== 'GET'
        && req.baseUrl.indexOf('/api/v1/access_confirmation') === -1
        && req.baseUrl.indexOf('/api/v1/access_points') === -1
        && req.baseUrl.indexOf('/api/v1/alerts') === -1
      ) {
        res.status(403).json({success: false, message: 'Forbidden'})
        return true
      }
      break
    case 'manager':
      if (req.method !== 'GET' && roles[user.role].every(url => req.baseUrl.indexOf(url) === -1)) {
        res.status(403).json({success: false, message: 'Forbidden'})
        return true
      }
      break
    case 'installer':
      if (roles[user.role].every(url => req.baseUrl.indexOf(url) === -1)) {
        res.status(403).json({success: false, message: 'Forbidden'})
        return true
      }
      break
  }

  return false
}

function testCheckUser(req, res, next) {
  passport.authenticate('jwt', {session: false}, (err, user) => {
    if (err) {
      res.status(err.status || 500).json({success: false, message: err.message});
      return
    }
    user = {login: 'test-user', role: process.env.USER_ROLE}
    if (process.env.USER_ROLE && checkError(user, req, res)) {
      return
    }
    req.user = user
    next()
  })(req, res, next)
}

function checkUser(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({success: false, message: 'No token provided'});
  }

  const token = authHeader.split(' ')[1];

  jwt.verify(token, CertBuilder.secret, (err, user) => {
    if (err) {
      return res.status(403).json({success: false, message: 'Invalid token'});
    }

    if (checkError(user, req, res)) {
      return;
    }

    user.staff = {};
    if (!user.user) {
      req.user = user;
      next();
      return;
    }

    StaffModel.findById(user.user).then(staff => {
      user.data_.staff = staff.data_;
      req.user = user;
      next();
    }).catch(() => {
      req.user = user;
      next();
    });
  });
}

function checkAdmin(req, res, next) {
  checkUser(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({success: false, message: 'Forbidden'});
    }
    next();
  });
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
    return process.env.NODE_ENV === 'test' ? testCheckUser : checkUser
  }

  static get checkAdminFunc() {
    return checkAdmin
  }

  static set passport(value) {
    passport = value
  }

  static get roles() {
    return roles
  }
}

module.exports = AuthCheck
