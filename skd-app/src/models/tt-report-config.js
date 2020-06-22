'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../services/auth'
import Util from '../util'
import { DateTime } from 'luxon'

class TtReportConfigModel {

  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/tt_report/configs',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(configs => resolve(configs.map(config => new TtReportConfigModel(config))))
      .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      period: 'day',
      outer_zones: [],
      inner_zones: [],
      staff_filter: [],
      work_start_time: '09:00',
      work_end_time: '17:00',
      work_day_length_min: 8*60
    }

    let dt = DateTime.fromFormat(this.data_.work_start_time, 'HH:mm')
    if (!dt.isValid) { this.data_.work_start_time = '09:00' }
    dt = DateTime.fromFormat(this.data_.work_end_time, 'HH:mm')
    if (!dt.isValid) { this.data_.work_end_time = '17:00' }
    this.data_.work_day_length_min = this.data_.work_day_length_min || 8*60

    this.data_.staff_filter = this.data_.staff_filter || []
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string} */
  get period() { return this.data_.period }
  /** @type {string[]} */
  get outer_zones() { return this.data_.outer_zones }
  /** @type {string[]} */
  get inner_zones() { return this.data_.inner_zones }
  /** @type {object} */
  get staff_filter() { return this.data_.staff_filter }
  /** @type {string} */
  get work_start_time() { return this.data_.work_start_time }
  /** @type {string} */
  get work_end_time() { return this.data_.work_end_time }
  /** @type {number} */
  get work_day_length_min() { return this.data_.work_day_length_min }


  /** @type {string} */
  set name(value) { this.data_.name = value }
  /** @type {string[]} */
  set period(value) { this.data_.period = value }
  /** @type {string[]} */
  set staff_filter(value) { this.data_.staff_filter = value }
  /** @type {string} */
  set work_start_time(value) { this.data_.work_start_time = value }
  /** @type {string} */
  set work_end_time(value) { this.data_.work_end_time = value }
  /** @type {number} */
  set work_day_length_min(value) { this.data_.work_day_length_min = value }

  /**
   * Create new apb report configuration on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/tt_report/configs',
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
        url: '/api/v1/tt_report/configs/' + this.uuid,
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
        url: '/api/v1/tt_report/configs/' + this.uuid,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }
}

export default TtReportConfigModel
