'use strict'
import m from 'mithril'

export default class CommandModel {
  static get APPLY_STAFF_PROPERTIES() { return 'APPLY STAFF PROPERTIES' }

  static sendCommand(command) {
    if (command === this.APPLY_STAFF_PROPERTIES) {
      m.request({ method: 'POST', url: `/api/v1/commands/${command}` })
        .then()
        .catch()
    }
  }
}
