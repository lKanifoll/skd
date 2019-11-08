/**
 * Device model module
 * @module models/device
 * @see DeviceModel
 * @see SubdeviceModel
 */

'use strict'
import m from 'mithril'
import SubdeviceModel from './subdevice'
import Util from '../util'
import AuthService from '../services/auth'

/**
 * @class DeviceModel represents device
 * @alias DeviceModel
 */
class DeviceModel {
  /**
   * @typedef DeviceModel.DeviceParameters
   * @type {object}
   * @property {string} [uuid]                                      - device UUID
   * @property {string} address                                     - device bus address
   * @property {string} name                                        - device name
   * @property {string} controller                                  - device host
   * @property {string} [model_name]                                - device model name
   * @property {string} [vendor]                                    - vendor specific string
   * @property {number} baudrate                                    - device baudrate
   * @property {SubdeviceModel.SubdeviceParameters[]} [subdevices]  - device subdevices array
   */

  /**
   * Load all devices from server
   * @return {Promise<DeviceModel[]>} promise with all system devices
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/devices',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(devices => {
          resolve(devices.map(device => new DeviceModel(device)))
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load device by UUID
   * @param  {string} uuid - device UUID
   * @return {Promise<DeviceModel>}      promise with specified device
   */
  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/devices/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(new DeviceModel(data)))
        .catch(err => reject(err))
    })
  }

  /**
   * Create new device model from device parameters
   * @param {DeviceModel.DeviceParameters} data - device parameters
   */
  constructor(data) {
    this.data_ = data
    this.subdevices_ = []
    this.modifyed_ = false
    if (data.subdevices) {
      this.subdevices_ = data.subdevices.map(subdev => new SubdeviceModel(subdev, this))
      this.subdevices_.sort((a, b) => {
        if (a.address > b.address) { return 1 }
        if (a.address < b.address) { return -1 }
        return 0
      })
      delete this.data_.subdevices
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get controller() { return this.data_.controller }
  /** @type {string} */
  get address() { return this.data_.address }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {string} */
  get description() { return `${this.data_.name} ${this.data_.address}` }
  /** @type {SubdeviceModel[]} */
  get subdevices() { return this.subdevices_ }
  /** @type {string} */
  get vendor() { return this.data_.vendor }
  /** @type {number} */
  get baudrate() { return this.data_.baudrate }
  /** @type {boolean} */
  get modifyed() { return this.modifyed_ }
  /** @type {string} */
  get model_name() { return this.data_.model_name }

  /** @type {string} */
  set name(value) { this.data_.name = value }
  /** @type {number} */
  set baudrate(value) { this.data_.baudrate = value }
  /** @type {boolean} */
  set modifyed(value) { this.modifyed_ = !!value }

  /**
   * Save device from device search results in system
   * @return {Promise} empty promise
   */
  save() {
    this.data_.subdevices = this.subdevices_.map(subdev => subdev.data)

    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/devices/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          delete this.data_.subdevices
          resolve()
        })
        .catch(err => {
          delete this.data_.subdevices
          reject(err)
        })
    })
  }

  /**
   * Remove device from system
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/devices/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Reload device data from server
   * @return {Promise} empty promise
   */
  async reload() {
    const model = await DeviceModel.load(this.uuid)
    this.data_ = model.data_
    this.subdevices_ = model.subdevices_
    this.modifyed_ = false
  }

  /**
   * Compare with another device
   * @param  {DeviceModel}  other - device to compare with
   * @return {Boolean}       equal or not
   */
  isEqual(other) {
    if (this.address !== other.address) { return false }
    if (this.subdevices.length !== other.subdevices.length) { return false }
    for (let sub of this.subdevices) {
      if (sub.findEqual(other.subdevices) === -1) { return false }
    }

    return true
  }
}

export default DeviceModel
