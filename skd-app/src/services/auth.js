/**
 * Authorization service module
 * @module services/auth
 * @see AuthService
 */

import m from 'mithril'
import jwt from 'jsonwebtoken'
import { Duration } from 'luxon'

let authData = {}

/**
 * @class AuthService represents authorization service
 * @alias AuthService
 */
class AuthService {
  /**
   * @typedef AuthService.AuthInfo
   * @type {object}
   * @property {string} login   - authorized user login
   * @property {string} role    - authorized user privileges role
   * @property {string} expires - token expiration timestamp
   * @property {string} token   - raw token
   */

  /**
   * Authorization token
   * @type {string|undefined}
   */
  static get token() {
    if (!authData.token) {
      this.readLocalToken()
    }

    return authData.token
  }

  static get login() {
    if (!authData.token) {
      this.readLocalToken()
    }

    return authData.login
  }

  static get role() {
    if (!authData.token) {
      this.readLocalToken()
    }

    return authData.role
  }

  static get time_to_expire() {
    if (!authData.token) {
      this.readLocalToken()
    }

    if (!authData.token) { return '0:00' }

    const time = authData.expires * 1000 - Date.now()
    if (time < 0) { return '0:00' }
    return Duration.fromMillis(time).toFormat('h:mm')
  }

  /**
   * Authorization info: user and token
   * @type {AuthService.AuthInfo}
   */
  static get authInfo() {
    return authData
  }

  static requestToken(url, login, password, captcha, token) {
    return m.request({
      method: 'POST',
      url,
      data: login ? {
        login,
        password,
        captcha_solve: captcha,
        captcha_token: token
      } : undefined,
      headers: !login ? { Authorization: `Bearer ${AuthService.token}` } : undefined,
      extract: xhr => {
        const res = JSON.parse(xhr.responseText)
        if (xhr.status !== 200) {
          const err = new Error(res.message)
          err.status = xhr.status
          throw err
        }

        return res
      }
    })
      .then(data => {
        localStorage.setItem('token', data.token)
        const decoded = jwt.decode(data.token)
        authData = {
          login: decoded.login,
          role: decoded.role,
          expires: decoded.exp,
          token: data.token,
          staff: decoded.staff
        }
        return authData
      })
  }

  /**
   * Read token from local storage if any
   */
  static readLocalToken() {
    authData = {}
    const token = localStorage.getItem('token')
    if (token && token !== 'null') {
      const decoded = jwt.decode(token)
      authData = {
        login: decoded.login,
        role: decoded.role,
        expires: decoded.exp,
        staff: decoded.staff,
        token
      }
    }
  }

  /**
   * Authenticate with credentials
   * @param  {string} login    - auth user login
   * @param  {string} password - auth user password
   * @return {Promise<AuthService.AuthInfo>}          authorization info
   */
  static authenticate(login, password, captcha, token) {
    return new Promise((resolve, reject) => {
      this.readLocalToken()

      if (authData.token) {
        return resolve(authData)
      }

      return AuthService.requestToken('/api/v1/login', login, password, captcha, token)
        .then(data => resolve(data)).catch(err => reject(err))
    })
  }

  static extendSession() {
    return new Promise((resolve, reject) => {
      AuthService.requestToken('/api/v1/extend_session').then(data => resolve(data)).catch(err => reject(err))
    })
  }

  /**
   * Logout from server
   */
  static logout() {
    authData = {}
    localStorage.removeItem('token')
  }

  /**
   * Load captcha from server
   * @return {Promise<object>} promise with captcha data
   */
  static loadCaptcha() {
    return new Promise((resolve, reject) => {
      m.request('/api/captcha')
        .then(data => resolve(data))
        .catch(err => reject(err))
    })
  }
}

export default AuthService
