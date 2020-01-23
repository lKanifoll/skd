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
   * Default devices loading page size
   * @type {number}
   */
  static get DEFAULT_PAGE_SIZE() { return 30 }

   /**
    * Load devices page from server
    * @param  {number} page                                      - page number
    * @param  {number} [page_size=DeviceModel.DEFAULT_PAGE_SIZE] - page size
    * @return {Promise<DeviceModel[]>}                           devices page
    */
   static loadPage(page, page_size = DeviceModel.DEFAULT_PAGE_SIZE) {
     return new Promise((resolve, reject) => {
       m.request({
         method: 'GET',
         url: '/api/v1/devices',
         data: { page, page_size },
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
    * Load devices with errors page from server
    * @param  {number} page                                      - page number
    * @param  {number} [page_size=DeviceModel.DEFAULT_PAGE_SIZE] - page size
    * @return {Promise<DeviceModel[]>}                           devices page
    */
   static loadErrorsPage(page, page_size = DeviceModel.DEFAULT_PAGE_SIZE) {
     return new Promise((resolve, reject) => {
       m.request({
         method: 'GET',
         url: '/api/v1/devices/have_errors',
         data: { page, page_size },
         headers: { 'Authorization': `Bearer ${AuthService.token}` },
         extract: Util.extractor
       })
        .then(devices => resolve(devices.map(device => new DeviceModel(device))))
        .catch(err => reject(err))
     })
   }

   /**
   * Load devices with notifications page from server
   * @param  {number} page                                      - page number
   * @param  {number} [page_size=DeviceModel.DEFAULT_PAGE_SIZE] - page size
   * @return {Promise<DeviceModel[]>}                           devices page
   */
   static loadNotificationsPage(page, page_size = DeviceModel.DEFAULT_PAGE_SIZE) {
     return new Promise((resolve, reject) => {
       m.request({
         method: 'GET',
         url: '/api/v1/devices/have_notifications',
         data: { page, page_size },
         headers: { 'Authorization': `Bearer ${AuthService.token}` },
         extract: Util.extractor
       })
       .then(devices => resolve(devices.map(device => new DeviceModel(device))))
       .catch(err => reject(err))
     })
   }

  /**
   * Load all devices from server
   * @return {Promise<DeviceModel[]>} promise with all system devices
   */
  static async loadAll() {
    const all = []
    for (let i = 1 ;; ++i) {
      const page = await DeviceModel.loadPage(i)
      all.push(...page)
      if (page.length < DeviceModel.DEFAULT_PAGE_SIZE) { break }
    }

    return all
  }

  /**
   * Load all devices with errors from server
   * @return {Promise<DeviceModel[]>} promise with all devices with error status
   */
  static async loadAllErrors() {
    const all = []
    for (let i = 1 ;; ++i) {
      const page = await DeviceModel.loadErrorsPage(i)
      all.push(...page)
      if (page.length < DeviceModel.DEFAULT_PAGE_SIZE) { break }
    }

    return all
  }

  /**
   * Load all devices with notifications from server
   * @return {Promise<DeviceModel[]>} promise with all devices with error status
   */
  static async loadAllNotifications() {
    const all = []
    for (let i = 1 ;; ++i) {
      const page = await DeviceModel.loadNotificationsPage(i)
      all.push(...page)
      if (page.length < DeviceModel.DEFAULT_PAGE_SIZE) { break }
    }

    return all
  }

  /**
   * Load all devices controllers list
   * @return {Promise<string[]>} controllers list
   */
  static loadControllersList() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/devices/controllers_list`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data))
        .catch(err => reject(err))
    })
  }

  /**
   * Load all devices on specified controller
   * @param  {string} serial - controller serial
   * @return {Promise<DeviceModel[]>}        devices on controller
   */
  static loadByController(serial) {
      return new Promise((resolve, reject) => {
        m.request({
          method: 'GET',
          url: `/api/v1/devices/by_controller/${serial}`,
          headers: { 'Authorization': `Bearer ${AuthService.token}` },
          extract: Util.extractor
        })
          .then(devices => resolve(devices.map(device => new DeviceModel(device))))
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
   * Find device on controller by address
   * @param  {string} controller - controller serial
   * @param  {string} address    - device address
   * @return {Promise<DeviceModel>}            found device model
   */
  static findByAddr(controller, address) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/devices/find',
        data: { controller, device_address: address},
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
    this.body_opened_ = false
    this.has_link_ = true
    this.has_error_ = false
    this.modifyed_ = false
    if (data.subdevices) {
      data.subdevices.forEach(data => {
        const sub = new SubdeviceModel(data, this)

        if (sub.type === 'tamper' && sub.error_status) { this.body_opened_ = true }
        if (sub.type === 'link' && sub.error_status) { this.has_link_ = false }
        if (sub.error_status && sub.access_point) { this.has_error_ = true }

        this.subdevices_.push(sub)
      })

      this.subdevices_.sort((a, b) => {
        if (a.address > b.address) { return 1 }
        if (a.address < b.address) { return -1 }
        return 0
      })

      delete this.data_.subdevices
    }

    this.isStr20_ = this.data_.model_name ? this.data_.model_name.toLocaleLowerCase().indexOf('str1-ap') !== -1 : false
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
  get modified() { return this.modifyed_ }
  /** @type {string} */
  get model_name() { return this.data_.model_name }
  /** @type {boolean} */
  get body_opened() { return this.body_opened_ }
  /** @type {boolean} */
  get has_link() { return this.has_link_ }
  /** @type {boolean} */
  get has_error() { return this.has_error_ }
  /** @type {boolean} */
  get is_str20() { return this.isStr20_ }


  /** @type {string} */
  set name(value) { this.data_.name = value }
  /** @type {number} */
  set baudrate(value) { this.data_.baudrate = value }
  /** @type {boolean} */
  set modified(value) { this.modifyed_ = !!value }

  hasSubdevice(address) {
    return this.subdevices_.find(sub => sub.address === address) !== undefined
  }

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
          this.modifyed_ = false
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
    this.has_error_ = model.has_error_
    this.has_link_ = model.has_link_
    this.body_opened_ = model.body_opened_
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
