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
      type: 'INFO',
      reason: ''
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get type() { return this.data_.type }
}

export default UserNotificationModel
