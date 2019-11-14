'use strict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'

class CommandModel {
  static get APPLY_STAFF_PROPERTIES() { return 'APPLY STAFF PROPERTIES' }
  static get TEST_FLASH() { return 'TEST_FLASH' }

  static sendCommand(command) {
    if (command === this.APPLY_STAFF_PROPERTIES || command === this.TEST_FLASH) {
      return new Promise((resolve, reject) => {
        m.request({
          method: 'POST',
          url: `/api/v1/commands/${command}`,
          headers: { 'Authorization': `Bearer ${AuthService.token}` },
          extract: Util.extractor
        })
        .then(() => resolve())
        .catch(err => reject(err))
      })
    } else {
      return Promise.reject(new Error(`Unknown command "${command}"`))
    }
  }
}

export default CommandModel
