/**
 * Authorization service module
 * @module services/auth
 * @see AuthService
 */

'use strict'
import m from 'mithril'
import jwt from 'jsonwebtoken'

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

  /**
   * Authorization info: user and token
   * @type {AuthService.AuthInfo}
   */
  static get authInfo() {
    return authData
  }

  /**
   * Read token from local storage if any
   */
  static readLocalToken() {
    authData = {}
    const token = localStorage.getItem('token')
    if (token && token !== 'null') {
      const decoded = jwt.decode(token)

      // Check if token not expired yet
      if (new Date(decoded.exp*1000) > Date.now()) {
        authData = {
          login: decoded.login,
          role: decoded.role,
          expires: decoded.exp,
          token: token
        }
      }
    }
  }

  /**
   * Authenticate with credentials
   * @param  {string} login    - auth user login
   * @param  {string} password - auth user password
   * @return {Promise<AuthService.AuthInfo>}          authorization info
   */
  static authenticate(login, password) {
    return new Promise((resolve, reject) => {
      this.readLocalToken()

      if (authData.token) {
        resolve(authData)
      }

      m.request({
        method: 'POST',
        url: '/api/v1/login',
        data: { login, password },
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
            token: data.token
          }
          resolve(authData)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Logout from server
   */
  static logout() {
    authData = {}
    localStorage.removeItem('token')
  }
}

export default AuthService
