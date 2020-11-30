/**
 * Server info model implementation
 * @module models/info
 * @see InfoModel
 */

import m from 'mithril'
import Util from '../utils/util'
import AuthService from '../services/auth'

/**
 * @class InfoModel represents server description model
 * @alias InfoModel
 */
class InfoModel {
  /**
   * @typedef InfoModel.ServerParameters
   * @type {object}
   * @property {string} serial                    - controller serial
   * @property {number} current_time              - controller current UTC timestamp
   * @property {string} current_date_time_string  - controller date/time string
   * @property {string} cpu_description           - controller CPU description string
   * @property {number} cpu_load                  - current CPU load
   * @property {number} memory_total              - controller total RAM
   * @property {number} memory_usage              - current RAM usage
   * @property {number} uptime                    - system uptime in seconds
   * @property {object} version                   - firmware version
   * @property {string} licence                   - licence type
   */

  /**
   * Load server info
   * @return {Promise<ServerInfo>} promise with InfoModel instance
   */
  static load() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/info',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(info => resolve(new InfoModel(info)))
        .catch(err => reject(err))
    })
  }

  /**
   * Create new server info model
   * @param {InfoModel.ServerParameters} info - server info description
   */
  constructor(info) {
    this.data_ = info
    this.data_.version = info.version || { main: '0.0.0' }
  }

  /** @type {string} */
  get serial() { return this.data_.serial }

  /** @type {number} */
  get current_time() { return this.data_.current_time }

  /** @type {string} */
  get current_date_time_string() { return this.data_.current_date_time_string }

  /** @type {string} */
  get cpu_description() { return this.data_.cpu_description }

  /** @type {number} */
  get cpu_load() { return this.data_.cpu_load }

  /** @type {number} */
  get memory_total() { return this.data_.memory_total }

  /** @type {number} */
  get memory_usage() { return this.data_.memory_usage }

  /** @type {object} */
  get version() { return this.data_.version }

  /** @type {number} */
  get disk_usage() { return this.data_.disk_usage }

  /** @type {number} */
  get disk_total() { return this.data_.disk_total }

  /** @type {number} */
  get uptime() { return this.data_.uptime }

  /** @type {string} */
  get licence() { return this.data_.licence }
}

export default InfoModel
