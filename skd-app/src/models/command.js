'use strict'
import m from 'mithril'

export default class CommandModel {
  static get APPLY_STAFF_PROPERTIES() { return 'APPLY STAFF PROPERTIES' }

  static sendCommand(command) {
    if (command === this.APPLY_STAFF_PROPERTIES) {
      return new Promise((resolve, reject) => {
        m.request({ method: 'POST', url: `/api/v1/commands/${command}` })
        .then(() => resolve())
        .catch(err => reject(err))        
      })
    } else {
      return Promise.reject(new Error(`Unknown command "${command}"`))
    }
  }
}
