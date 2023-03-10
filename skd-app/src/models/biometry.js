/**
 * Biometry model module
 * @module models/biometry
 * @see BiometryModel
 */

import { v1 as genUuid } from 'uuid'
import m from 'mithril'
import BasicModel from './basic-model'
import Validations from '../utils/validations'
import AuthService from '../services/auth'
import Util from '../utils/util'

/**
 * @class BiometryModel represents biometry
 * @extends BasicModel
 * @alias BiometryModel
 */

class BiometryModel extends BasicModel {
  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/biometry' }

  static get availableReaderModels() {
    return ['BioSmart 5M', 'BioSmart Quasar', 'BioSmart PV-WTC', 'BioSmart WTC2', 'BioSmart 4', 'ZKTeco 3.x', 'Hikvision ISAPI']
  }

  static updateAllSubdevices() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/biometry_update',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(t => {
          resolve(t)
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  /**
   * get biometry sub devices update status in common and by devices
   */
  static getBiometryUpdateStatus() {
    return new Promise((resolve, reject) => m.request({
      method: 'GET',
      url: '/api/v1/biometry_update',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(res => {
      resolve(res)
    })
      .catch(err => reject(err)))
  }

  constructor(data) {
    super(data)

    /** два поля закомменчены и для них установлены значения по умолчанию в соответствии с задачей SKD-1098 */
    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      serial: '0',
      ip: '',
      model: '',
      identification_method: 'bio',
      subdevice: ''
    }
  }

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {string} */
  set ip(value) { this.data_.ip = value }

  /** @type {string} */
  set model(value) { this.data_.model = value }

  /** @type {string} */
  set identification_method(value) { this.data_.identification_method = value }

  /** @type {string} */
  set subdevice(value) { this.data_.subdevice = value }

  /** @type {string} */
  set serial(value) { this.data_.serial = value }

  /** @type {string} */
  set controller(value) {
    if (!value) {
      this.data_.subdevice = ''
      this.controller_ = ''
    } else {
      this.controller_ = value
    }
  }

  /** @type {string} */
  set login(value) {
    this.data_.login = value
  }

  /** @type {string} */
  set password(value) {
    this.data_.password = value
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get ip() { return this.data_.ip }

  /** @type {string} */
  get model() { return this.data_.model }

  /** @type {string} */
  get identification_method() { return this.data_.identification_method }

  /** @type {string} */
  get subdevice() { return this.data_.subdevice }

  /** @type {string} */
  get serial() { return this.data_.serial }

  /** @type {string} */
  get controller() { return this.controller_ }

  /** @type {boolean} */
  get valid() { return Validations.ip(this.data_.ip) }

  /** @type {string} */
  get login() { return this.data_.login }
}

export default BiometryModel
