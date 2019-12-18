/**
 * UserNotificationModel module
 * @module models/user-notification
 * @see UserNotificationModel
 * @see DeviceModel
 */

'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../util'
import genUuid from 'uuid/v1'

/**
 * @class UserNotificatoinModel implements user defined notification
 * @alias UserNotificationModel
 */
class UserNotificationModel {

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

  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      signal_up_notification_type: 'ALERT',
      signal_down_notification_type: 'INFO',
      error_code: 4001,
      reason: '',
      signal_input_devices: []
    }

    this.generateTextClasses()
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get up_type() { return this.data_.signal_up_notification_type }
  /** @type {string} */
  get down_type() { return this.data_.signal_down_notification_type }
  /** @type {number} */
  get error_code() { return this.data_.error_code }
  /** @type {string} */
  get reason() { return this.data_.reason }
  /** @type {string[]} */
  get devices() { return this.data_.signal_input_devices }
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
  set reason(value) { this.data_.reason = value }
  /** @type {number} */
  set error_code(value) { this.data_.error_code = value }

  addDevice(deviceUuid, subdevAddr) {
    this.data_.signal_input_devices.push(`${deviceUuid}:${subdevAddr}`)
  }

  removeDevice(deviceUuid, subdevAddr) {
    this.data_.signal_input_devices = this.data_.signal_input_devices.filter(id => id !== `${deviceUuid}:${subdevAddr}`)
  }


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
}

export default UserNotificationModel
