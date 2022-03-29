/**
 * DeviceManagement model module
 * @module libraries/device-management
 * @see DeviceManagement
 */

import m from 'mithril'
import Util from '../utils/util'
import AuthService from '../services/auth'
import Icon from '../components/common/icon'

const DEVICE_EVENT_RU_NAMES = {
  pass: 'Разрешить проход'
}

const DEVICE_EVENT_COLORS = {
  pass: '#000'
}

const DEVICE_EVENT_ICON_NAME = {
  pass: 'walking'
}

/**
 * Class DeviceManagement represents available device events
 * @alias DeviceManagement
 */
class DeviceManagement {
  static get API_PATH() { return '/api/v1/device_management' }

  static getRuName(eventName) {
    const ruName = DEVICE_EVENT_RU_NAMES[eventName]
    if (!ruName) { throw new Error(`There is no device event "${eventName}"`) }
    return ruName
  }

  static getEventColor(eventName) {
    const eventColor = DEVICE_EVENT_COLORS[eventName]
    if (!eventColor) { throw new Error(`There is no device event "${eventName}"`) }
    return eventColor
  }

  static getEventIconName(eventName) {
    const eventIconName = DEVICE_EVENT_ICON_NAME[eventName]
    if (!eventIconName) { throw new Error(`There is no device event "${eventName}"`) }
    return eventIconName
  }

  static getEventIcon(eventName, params) {
    return m(Icon, {
      name: this.getEventIconName(eventName),
      color: this.getEventColor(eventName),
      ...params
    })
  }

  /** Send universal device event */
  static sendDeviceEvent(data) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `${this.API_PATH}/send_event`,
        data,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /** Send device pass event */
  static sendPassEvent(data) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `${this.API_PATH}/send_pass_event`,
        data,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}

export default DeviceManagement
