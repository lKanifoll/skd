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
      sensor_type: 'NC'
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
  set uuid(value) { this.data_.uuid = value }
  /** @type {string} */
  set name(value) { this.data_.name = value }
}

export default AccessPointsAutomationModel
