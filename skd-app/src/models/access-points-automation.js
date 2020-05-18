/**
 * Access points automation model module
 * @module models/access-points-automation
 * @see AccessPointsAutomationModel
 * @see AccessPointModel
 * @see DeviceModel
 */

import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../util'
import genUuid from 'uuid/v1'

/**
 * @class AccessPointsAutomationModel implments access points automation model
 * @alias AccessPointsAutomationModel
 */
class AccessPointsAutomationModel {

  /**
   * @typedef AccessPointsAutomationParameters
   * @type {object}
   * @property {string} uuid
   * @property {string} name
   * @property {string[]} access_points           - access points which state will be changed on triggering
   * @property {string} access_points_state       - state to set access points to on automation triggerred
   * @property {string} [sensor]                  - sensor to trigger automation in format: <device_UUID>:<subdevice_address>
   * @property {number} [code]                    - code to trigger automation
   * @property {string} [sensor_type]             - sensort type: NC or NO (if not specified - assumed NC)
   * @property {string} [state_return_timout_sec] - timeout to return access points to initial state
   */

  /**
   * Load all access points automations from server
   * @return {Promise<AccessPointsAutomationModel[]>} - promise with loaded models
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points_automations',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(autos => resolve(autos.map(auto => new AccessPointsAutomationModel(auto))))
      .catch(err => reject(err))
    })
  }

  /**
   * Create new AccessPointsAutomationModel instance from raw data
   * @param {AccessPointsAutomationModel.AccessPointsAutomationParameters} data - raw data
   */
  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      access_points: [],
      access_points_state: 'NORMAL',
      sensor_type: 'NC',
      return_to_initial_state: false
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string[]} */
  get access_points() { return this.data_.access_points }
  /** @type {string} */
  get access_points_state() { return this.data_.access_points_state }
  /** @type {string} */
  get sensor() { return this.data_.sensor }
  /** @type {string} */
  get sensor_type() { return this.data_.sensor_type }
  /** @type {boolean} */
  get return_to_initial_state() { return this.data_.return_to_initial_state }
  /** @type {number} */
  get state_return_timout_sec() { return this.data_.state_return_timout_sec }
  /** @type {boolean} */
  get sensor_line_control() { return this.data_.sensor_line_control }
  /** @type {number} */
  get code() { return this.data_.code }

  /** @type {string} */
  set uuid(value) { this.data_.uuid = value }
  /** @type {string} */
  set name(value) { this.data_.name = value }
  /** @type {string} */
  set access_points(value) { this.data_.access_points = value }
  /** @type {string} */
  set access_points_state(value) { this.data_.access_points_state = value }
  /** @type {string} */
  set sensor(value) { if (value) { this.data_.sensor = value } else { delete this.data_.sensor } }
  /** @type {string} */
  set sensor_type(value) { this.data_.sensor_type = value }
  /** @type {boolean} */
  set return_to_initial_state(value) {
    this.data_.return_to_initial_state = value
    if (!value) { delete this.data_.state_return_timout_sec }
  }
  /** @type {number} */
  set state_return_timout_sec(value) { this.data_.state_return_timout_sec = value }
  /** @type {boolean} */
  set sensor_line_control(value) { this.data_.sensor_line_control = !!value }
  /** @type {number} */
  set code(value) { this.data_.code = value }

  /**
   * Save access points automation on server
   * @return {Promise} empty promise
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/access_points_automations/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  /**
   * Create new access points automation on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/access_points_automations',
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  /**
   * Delete access points automation from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/access_points_automations/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }
}

export default AccessPointsAutomationModel
