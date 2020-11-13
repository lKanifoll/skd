/**
 * LPR model implementation module
 * @module models/license-plate-recognition
 * @see LicensePlateRecognitionModel
 */

'use strict'
import BasicModel from "./basic-model";
import genUuid from 'uuid/v1'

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


  constructor(data) {
    super(data)

    this.data_ = data ? data : {
      uuid: genUuid(),
      name: 'New Device',
      controller: '',
      onvif_url: '',
      type: 'RVI'
    }

    // if (!data) { this.data_.type = 'RVI' }
  }

  // Getters
  /** @type {string} */
  get uuid () { return this.data_.uuid }
  /** @type {string} */
  get name () { return this.data_.name }
  /** @type {string} */
  get controller () { return this.data_.controller }
  /** @type {string} */
  get onvif_url () { return this.data_.onvif_url }
  /** @type {string} */
  get type() { return this.data_.type }

  // Setters
  /** @type {string} */
  set name(value) { this.data_.name = value }
  /** @type {string} */
  set controller(value) { this.data_.controller = value }
  /** @type {string} */
  set onvif_url(value) { this.data_.onvif_url = value }
  /** @type {string} */
  set type(value) { this.data_.type = value }

}

export default LicensePlateRecognitionModel
