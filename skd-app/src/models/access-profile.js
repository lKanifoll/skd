/**
 * Access profile model
 * @module models/access-profile
 * @see AccessProfileModel
 * @see AccessPointModel
 * @see ScheduleModel
 */

'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../services/auth'
import Util from '../util'

/**
 * @class AccessProfileModel represents access profile
 * @alias AccessProfileModel
 */
class AccessProfileModel {

  /**
   * @typedef AccessProfileModel.AccessPointConfig
   * @type {object}
   * @property {string} uuid          - access point UUID
   * @property {string} schedule_uuid - access point control schedule
   * @see AccessProfileModel
   * @see AccessPointModel
   */

  /**
   * @typedef AccessProfileModel.ProfileParameters
   * @type {object}
   * @property {string} uuid                                        - profile UUID
   * @property {string} name                                        - profile name
   * @property {AccessProfileModel.AccessPointConfig[]} access_points - profile's access points UUID and schedule
   * @see AccessProfileModel
   * @see AccessPointModel
   */

  /**
   * Load all access profiles from server
   * @return {Promise<AccessProfileModel[]>} array of access profile model instances
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_profiles',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(profiles => resolve(profiles.map(profile => new AccessProfileModel(profile))))
      .catch(err => reject(err))
    })
  }

  /**
   * Load access profile from server by it's UUID
   * @param  {string} uuid
   * @return {Promise<AccessProfileModel}      access profile with specified UUID
   */
  static loadById(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/access_profiles/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => {
        resolve(new AccessProfileModel(data))
      })
      .catch(err => reject(err))
    })
  }

  /**
   * Create new AccessProfileModel instance
   * @param {AccessProfileModel.ProfileParameters} data - access profile parameters
   */
  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      name: null,
      access_points: []
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {AccessProfileModel.AccessPointConfig[]} */
  get access_points() { return this.data_.access_points }

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /**
   * Set control schedule on access point
   * @param {string} pointUuid    - access point UUID
   * @param {string} scheduleUuid - schedule UUID
   */
  setAccessPointSchedule(pointUuid, scheduleUuid) {
    const found = this.data_.access_points.find(point => point.uuid === pointUuid )
    if (found) {
      found.schedule_uuid = scheduleUuid
    }
  }

  /**
   * Get access point's control schedule
   * @param {string} uuid    - access point UUID
   */
  getAccessPointSchedule(uuid) {
    const found = this.data_.access_points.find(point => point.uuid === uuid )
    if (found) { return found.schedule_uuid } else { return null }
  }

  /**
   * Add access point with corresponding control schedule
   * @param {string} pointUuid    - access point UUID
   * @param {string} scheduleUuid - schedule UUID
   */
  addAccessPoint(pointUuid, scheduleUuid) {
    const found = this.data_.access_points.find(point => point.uuid === pointUuid)
    if (found) {
      found.schedule_uuid = scheduleUuid
    } else {
      this.data_.access_points.push({ uuid: pointUuid, schedule_uuid: scheduleUuid })
    }
  }

  /**
   * Remove all access points from profile
   */
  clearAccessPoints() {
    this.data_.access_points = []
  }

  /**
   * Save access point parameters on server
   * @return {Promise} empty promise
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/access_profiles/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  /**
   * Create new access profile on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/access_profiles',
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  /**
   * Delete access profile from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/access_profiles/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }
}

export default AccessProfileModel
