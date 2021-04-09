/**
 * TemporaryAccessModel model module
 * @module models/temporary-access
 * @see TemporaryAccessModel
 */

import m from 'mithril'
import { DateTime } from 'luxon'
import BasicModel from './basic-model'
import AuthService from '../services/auth'
import Util from '../utils/util'

class TemporaryAccessModel extends BasicModel {
  static get API_PATH() { return '/api/v1/tmp_access' }

  static loadByUser(userUuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/by_user/${userUuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(models => resolve(models.map(model => new this(model))))
        .catch(err => reject(err))
    })
  }

  static loadByDate(date) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/by_date/${date}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(models => resolve(models.map(model => new this(model))))
        .catch(err => reject(err))
    })
  }

  static loadByUserAndDate(userUuid, date) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/by_user_and_date/${userUuid}/${date}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(models => resolve(models.map(model => new this(model))))
        .catch(err => reject(err))
    })
  }

  constructor(data) {
    super(data)
    if (!data) {
      this.data_ = {
        ...this.data_,
        user_uuid: '',
        interval_from: '9:00',
        interval_to: '18:00',
        date: DateTime.local().toFormat('dd.MM.yyyy'),
        access_points: []
      }
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get user_uuid() { return this.data_.user_uuid }

  /** @type {string} */
  get interval_from() { return this.data_.interval_from }

  /** @type {string} */
  get interval_to() { return this.data_.interval_to }

  /** @type {string} */
  get date() { return this.data_.date }

  /** @type {string[]} */
  get access_points() { return this.data_.access_points }

  /** @type {string} */
  set user_uuid(value) { this.data_.user_uuid = value }

  /** @type {string} */
  set interval_from(value) { this.data_.interval_from = value }

  /** @type {string} */
  set interval_to(value) { this.data_.interval_to = value }

  /** @type {string} */
  set date(value) { this.data_.date = value }

  /** @type {string[]} */
  set access_points(value) { this.data_.access_points = value }
}

export default TemporaryAccessModel
