/**
 * Access profile model
 * @module models/access-profile
 * @see AccessProfileModel
 * @see AccessPointModel
 * @see ScheduleModel
 */

import BasicModel from './basic-model'

/**
 * @class AccessProfileModel represents access profile
 * @extends BasicModel
 * @alias AccessProfileModel
 * @see ScheduleModel
 * @see BasicModel
 */
class AccessProfileModel extends BasicModel {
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
    * Model API base path
    * @readonly
    * @type {String}
    */
  static get API_PATH() { return '/api/v1/access_profiles' }

  /**
   * Create new AccessProfileModel instance
   * @param {AccessProfileModel.ProfileParameters} data - access profile parameters
   */
  constructor(data) {
    super(data)
    if (!data) {
      this.data_ = {
        ...this.data_,
        name: '',
        access_points: []
      }
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {AccessProfileModel.AccessPointConfig[]} */
  get access_points() { return this.data_.access_points }

  // Setters

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /**
   * Set control schedule on access point
   * @param {string} pointUuid    - access point UUID
   * @param {string} scheduleUuid - schedule UUID
   */
  setAccessPointSchedule(pointUuid, scheduleUuid) {
    const found = this.data_.access_points.find(point => point.uuid === pointUuid)
    if (found) {
      found.schedule_uuid = scheduleUuid
    }
  }

  /**
   * Get access point's control schedule
   * @param {string} uuid    - access point UUID
   */
  getAccessPointSchedule(uuid) {
    const found = this.data_.access_points.find(point => point.uuid === uuid)
    if (found) { return found.schedule_uuid }
    return null
  }

  /**
   * Add access point with corresponding control schedule
   * @param {string} pointUuid    - access point UUID
   * @param {string} scheduleUuid - schedule UUID
   */
  addAccessPoint(pointUuid, scheduleUuid, floors) {
    const found = this.data_.access_points.find(point => point.uuid === pointUuid)
    if (found) {
      found.schedule_uuid = scheduleUuid
    } else {
      this.data_.access_points.push({ floors: Object.fromEntries(floors), uuid: pointUuid, schedule_uuid: scheduleUuid })
    }
  }

  /**
   * Remove all access points from profile
   */
  clearAccessPoints() {
    this.data_.access_points = []
  }
}

export default AccessProfileModel
