'use strict'

class R3Connection {
  constructor(data) {
    this.data_ = data || {
      controller: '',
      ms1_address: '',
      zones: []
    }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }
  /** @type {string} */
  get ms1_address() { return this.data_.ms1_address }

  /** @type {string} */
  set controller(value) { this.data_.controller = value }
  /** @type {string} */
  set ms1_address(value) { this.data_.ms1_address = value }
}

export default R3Connection
