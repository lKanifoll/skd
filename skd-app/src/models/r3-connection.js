'use strict'

class R3Connection {
  constructor(data) {
    this.data_ = data || {
      controller: ''
    }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }

  set controller(value) { this.data_.controller = value }
}

export default R3Connection
