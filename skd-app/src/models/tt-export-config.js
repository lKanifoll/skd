'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../services/auth'
import Util from '../util'

class TtExportConfigModel {

  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/tt_export/configs',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(configs => resolve(configs.map(config => new TtExportConfigModel(config))))
      .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      period: 'day',
      format: 'CSV',
      delimeter: ';',
      outer_zones: [],
      inner_zones: [],
      staff_filter: []
    }

    this.data_.format = this.data_.format || 'CSV'
    this.data_.staff_filter = this.data_.staff_filter || []
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string} */
  get period() { return this.data_.period }
  /** @type {string} */
  get format() { return this.data_.format }
  /** @type {string} */
  get delimeter() { return this.data_.delimeter }
  /** @type {string[]} */
  get outer_zones() { return this.data_.outer_zones }
  /** @type {string[]} */
  get inner_zones() { return this.data_.inner_zones }
  get staff_filter() { return this.data_.staff_filter }


  /** @type {string} */
  set name(value) { this.data_.name = value }
  /** @type {string[]} */
  set period(value) { this.data_.period = value }
  /** @type {string} */
  set format(value) { this.data_.format = value }
  /** @type {string[]} */
  set delimeter(value) { this.data_.delimeter = value }
  set staff_filter(value) { this.data_.staff_filter = value }

  /**
   * Create new apb export configuration on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/tt_export/configs',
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
        url: '/api/v1/tt_export/configs/' + this.uuid,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: '/api/v1/tt_export/configs/' + this.uuid,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }
}

export default TtExportConfigModel
