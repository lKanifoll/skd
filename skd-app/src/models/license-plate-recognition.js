/**
 * LPR model implementation module
 * @module models/license-plate-recognition
 * @see LicensePlateRecognitionModel
 */

import { v1 as genUuid } from 'uuid'
import BasicModel from './basic-model'

/**
 * @class LicensePlateRecognitionModel represents tunable staff property
 * @alias LicensePlateRecognitionModel
 */
class LicensePlateRecognitionModel extends BasicModel {
  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/license_plate_recognition' }

  /**
   * Convert array to object by key UUID
   * @return {Object}
   */
  static getLpr(lpr) {
    const result = {}
    lpr.forEach(device => {
      result[device.data_.uuid] = device.data_
    })
    return result
  }

  constructor(data) {
    super(data)

    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      onvif_url: '',
      type: 'RVI',
      password: '',
      login: '',
    }
  }

  // Getters
  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get login() { return this.data_.login }

  /** @type {string} */
  get password() { return this.data_.password }

  /** @type {string} */
  get onvif_url() { return this.data_.onvif_url }

  /** @type {string} */
  get type() { return this.data_.type }

  /** @type {string} */
  get link_to_access_point_uuid() { return this.data_.link_to_access_point_uuid }

  // Setters

  /** @type {string} */
  set login(value) { this.data_.login = value }

  /** @type {string} */
  set password(value) { this.data_.password = value }

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {string} */
  set onvif_url(value) { this.data_.onvif_url = value }

  /** @type {string} */
  set type(value) { this.data_.type = value }
}

export default LicensePlateRecognitionModel
