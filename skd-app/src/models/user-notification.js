/**
 * UserNotificationModel module
 * @module models/user-notification
 * @see UserNotificationModel
 * @see DeviceModel
 * @see SubdeviceModel
 */

'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../util'
import genUuid from 'uuid/v1'

/**
 * @class UserNotificatoinModel implements user defined notification
 * @alias UserNotificationModel
 * @see DeviceModel
 * @see SubdeviceModel
 */
class UserNotificationModel {

  /**
   * One of INFO, WARN, ALERT
   * @typedef UserNotifcationModel.NotifictionType
   * @type {string}
   */

  /**
   * One of NC, NO
   * @typedef UserNotifcationModel.SensorType
   * @type {string}
   */

  /**
   * @typedef UserNotificationModel.UserNotificationParams
   * @type {object}
   * @property {string} uuid                                              - UUID
   * @property {UserNotificationModel.SensortType}                        - sensor type
   * @property {UserNotifcationModel.NotifictionType} notification_type   - type of notification generated on input signal up
   * @property {string} state_description                                 - state description on sensor triggered
   * @property {string[]} signal_input_devices                            - array of connected input subdevices in format: <device_uuid>:<subdevice_address>
   * @property {number} [error_code]                                      - notification error code
   * @property {string} [guarded_access_point]                            - guarded access point as notifcation condition
   * @see DeviceModel
   * @see SubdeviceModel
   */

  /**
   * Load all user notifications from server
   * @return {Promise<UserNotificationModel[]>} promise with loaded models instances
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/notification_events/user_defined_notifications',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(notifications => {
          resolve(notifications.map(notification => new UserNotificationModel(notification)))
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load user defined notification from server by UUID and add it to loaded list
   * @param  {string} uuid - user defined notification UUID
   * @return {Promise<UserNotificationModel>}      Promise with loaded user defined notification or error
   */
  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/notification_events/user_defined_notifications/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(new UserNotificationModel(data)))
        .catch(err => reject(err))
    })
  }

  /**
   * Create new user defined notification instance
   * @param {UserNotificationModel.UserNotificationParams} data - raw json data
   */
  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      sensor_type: 'NC',
      notification_type: 'ALERT',
      error_code: 4001,
      state_description: '',
      signal_input_devices: []
    }

    this.subdevices_ = []
    this.conditional_ = !!this.data_.guarded_access_point

    this.generateTextClass()
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {UserNotifcationModel.NotifictionType} */
  get sensor_type() { return this.data_.sensor_type }
  /** @type {UserNotifcationModel.NotifictionType} */
  get notification_type() { return this.data_.notification_type }
  /** @type {number} */
  get error_code() { return this.data_.error_code }
  /** @type {string} */
  get state_description() { return this.data_.state_description }
  /** @type {string[]} */
  get subdevices() { return this.subdevices_ }
  /** @type {string} */
  get text_class() { return this.textClass_ }
  /** @type {string} */
  get description() { return `Норма <-> ${this.state_description} (код ${this.error_code})` }
  /** @type {string} */
  get access_point() { return this.data_.guarded_access_point }
  /** @type {boolean} */
  get conditional() { return this.conditional_ }


  /** @type {string} */
  set sensor_type(value) { this.data_.sensor_type = value }
  /** @type {string} */
  set notification_type(value) {
    this.data_.notification_type = value
    this.generateTextClass()
  }
  /** @type {string} */
  set state_description(value) { this.data_.state_description = value }
  /** @type {number} */
  set error_code(value) { this.data_.error_code = value; if (!value) { delete this.data_.error_code } }
  /** @type {string} */
  set access_point(value) {
    if (!value) {
      delete this.data_.guarded_access_point
      this.conditional_ = false
    } else {
      this.data_.guarded_access_point = value
      this.conditional_ = true
    }
  }
  /** @type {boolean} */
  set conditional(value) {
    if (!value) {
      delete this.data_.guarded_access_point
      this.conditional_ = false
    } else {
      this.data_.guarded_access_point = ''
      this.conditional_ = true
    }
  }

  /**
   * Generate array of signal subdevices populated with SubdeviceModel instances
   * @param  {DeviceModel} devices - all available devices
   */
  setupDevices(devices) {
    devices.forEach(device => {
      device.subdevices.forEach(sub => {
        if (this.data_.signal_input_devices.find(item => item === `${device.uuid}:${sub.address}`)) {
          this.subdevices_.push(sub)
        }
      })
    })

    // Filter non-existent devices
    const tmp = this.data_.signal_input_devices
    this.data_.signal_input_devices = []
    tmp.forEach(id => {
      if (this.subdevices_.find(sub => `${sub.device.uuid}:${sub.address}` === id)) {
        this.data_.signal_input_devices.push(id)
      }
    })
  }

  /**
   * Add signal subdevice
   * @param {SubdeviceModel} subdevice
   */
  addSubdevice(subdevice) {
    if (!this.subdevices_.find(sub => sub.id === subdevice.id)) {
      this.subdevices_.push(subdevice)
      this.data_.signal_input_devices.push(`${subdevice.device.uuid}:${subdevice.address}`)
      subdevice.notification = this.uuid
    }
  }

  /**
   * Remove signal subdevice
   * @param {SubdeviceModel} subdevice
   */
  removeSubdevice(subdevice) {
    this.subdevices_ = this.subdevices_.filter(sub => sub.id !== subdevice.id)
    this.data_.signal_input_devices = this.data_.signal_input_devices.filter(id => id !== `${subdevice.device.uuid}:${subdevice.address}`)
    subdevice.notification = ''
  }

  /**
   * Check if specified subdevice in signal list
   * @param  {SubdeviceModel}  sub - subdevice to search for
   * @return {Boolean}     true/false
   */
  hasSubdevice(sub) {
    return this.subdevices_.find(item => item.id === sub.id)
  }

  /**
   * Generate text colors depending on notification types
   */
  generateTextClass() {
    switch (this.notification_type) {
      case 'INFO': this.textClass_ = 'text-primary'; break
      case 'WARN': this.textClass_ = 'text-warning'; break
      case 'ALERT': this.textClass_ = 'text-danger'; break
    }
  }

  /**
   * Create new user notification on server
   * @return {Promise} Empty promise or error
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/notification_events/user_defined_notifications',
        useBody: true,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(() => resolve()).catch(err => reject(err))
    })
  }

  /**
   * Save user notification data to server
   * @return {Promise} Empty promise or error
   */
  save() {
    return new Promise((resolve, reject) => {
      return m.request({
        method: 'PUT',
        url: `/api/v1/notification_events/user_defined_notifications/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(() => resolve()).catch(err => reject(err))
    })
  }

  /**
   * Delete user defined notification from server
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/notification_events/user_defined_notifications/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(() => resolve()).catch(err => reject(err))
    })
  }
}

export default UserNotificationModel
