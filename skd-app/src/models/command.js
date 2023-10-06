import m from 'mithril'
import Util from '../utils/util'
import AuthService from '../services/auth'

class CommandModel {
  static get APPLY_STAFF_PROPERTIES() { return 'APPLY_STAFF_PROPERTIES' }

  static get TEST_FLASH() { return 'TEST_FLASH' }

  static get REBOOT() { return 'REBOOT' }

  static get RESTART_REST_API() { return 'RESTART_REST_API' }

  static get CLEAR_CONFIG() { return 'CLEAR_CONFIG' }

  static sendCommand(command) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/commands/${command}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  static sendCommandWithSerial(command, value) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/commands/${command}?serial=${value}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor,
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}

export default CommandModel
