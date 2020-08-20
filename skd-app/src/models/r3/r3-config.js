'use strict'

import m from 'mithril'
import Util from '../../util'
import AuthService from '../../services/auth'

class R3ConfigModel {

  static load() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/r3/config',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(res => resolve(new R3ConfigModel(res)))
      .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data || {
      controller: '',
      configuration: {}
    }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }
  /** @type {object} */
  get configuration() { return this.data_.configuration }

  /** @type {string} */
  set controller(value) { this.data_.controller = value }
  /** @type {object} */
  set configuration(value) { this.data_.configuration = value }

  // save() {
  //   return new Promise((resolve, reject))
  // }
}

export default R3ConfigModel
