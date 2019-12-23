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
   * @typedef UserNotificationModel.UserNotificationParams
   * @type {object}
   * @property {string} uuid                                                        - UUID
   * @property {UserNotifcationModel.NotifictionType} signal_up_notification_type   - type of notification generated on input signal up
   * @property {UserNotifcationModel.NotifictionType} signal_down_notification_type - type of notification generated on input signal down
   * @property {string[]} signal_input_devices                                      - array of connected input subdevices in format: <device_uuid>:<subdevice_address>
   * @property {number} [error_code]                                                - notification error code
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
      signal_up_notification_type: 'ALERT',
      signal_down_notification_type: 'INFO',
      error_code: 4001,
      reason: '',
      signal_input_devices: []
    }

    this.subdevices_ = []

    this.generateTextClasses()
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {UserNotifcationModel.NotifictionType} */
  get up_type() { return this.data_.signal_up_notification_type }
  /** @type {UserNotifcationModel.NotifictionType} */
  get down_type() { return this.data_.signal_down_notification_type }
  /** @type {number} */
  get error_code() { return this.data_.error_code }
  /** @type {string} */
  get up_reason() { return this.data_.signal_up_notification_reason }
  /** @type {string} */
  get down_reason() { return this.data_.signal_down_notification_reason }
  /** @type {string[]} */
  get subdevices() { return this.subdevices_ }
  /** @type {string} */
  get up_text_class() { return this.upTextClass_ }
  /** @type {string} */
  get down_text_class() { return this.downTextCalss_ }

  /** @type {string} */
  set up_type(value) {
    this.data_.signal_up_notification_type = value
    this.generateTextClasses()
  }
  /** @type {string} */
  set down_type(value) {
    this.data_.signal_down_notification_type = value
    this.generateTextClasses()
  }
  /** @type {string} */
  set up_reason(value) { this.data_.signal_up_notification_reason = value }
  /** @type {string} */
  set down_reason(value) { this.data_.signal_down_notification_reason = value }
  /** @type {number} */
  set error_code(value) { this.data_.error_code = value }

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
  generateTextClasses() {
    switch (this.data_.signal_up_notification_type) {
      case 'INFO': this.upTextClass_ = 'text-primary'; break
      case 'WARN': this.upTextClass_ = 'text-warning'; break
      case 'ALERT': this.upTextClass_ = 'text-danger'; break
    }

    switch (this.data_.signal_down_notification_type) {
      case 'INFO': this.downTextCalss_ = 'text-primary'; break
      case 'WARN': this.downTextCalss_ = 'text-warning'; break
      case 'ALERT': this.downTextCalss_ = 'text-danger'; break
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
