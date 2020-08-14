/**
 * Authorization user model module
 * @module models/auth-user
 * @see AuthUserModel
 */

'use strict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'

/**
 * @class AuthUserModel represents authorization user model
 * @alias AuthUserModel
 */
class AuthUserModel {
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/auth_users',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(users => resolve(users.map(user => new AuthUserModel(user))))
        .catch(err => reject(err))
    })
  }

  constructor(params) {
    this.data_ = params || {
      login: '',
      password: '',
      user: '',
      role: 'admin'
    }
  }

  /** type {string} */
  get login() { return this.data_.login }
  /** type {string} */
  get password() { return this.data_.password || '' }
  /** type {string} */
  get user() { return this.data_.user }
  /** type {string} */
  get role() { return this.data_.role }

  /** type {string} */
  set login(value) { this.data_.login = value }
  /** type {string} */
  set password(value) {
    if (!value) { delete this.data_.password }
    else { this.data_.password = value }
  }
  /** type {string} */
  set user(value) { this.data_.user = value }
  /** type {string} */
  set role(value) { this.data_.role = value }

  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/auth_users',
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/auth_users/${this.login}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/auth_users/${this.login}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}

export default AuthUserModel
