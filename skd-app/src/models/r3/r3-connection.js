/**
 * @class R3Conection represents R3 connection description
 * @alias R3Connection
 */
class R3Connection {
  /**
   * @typedef R3Connection.Params
   * @type {object}
   * @property {string} controller    - controller serial
   * @property {string} ms1_address   - MS1 module address on controller RS-485 buss
   * @property {number} ms1_baud_rate - MS1 module baud rate on bus
   * @property {object[]} zones       - zone and access points correspondence
   */

  /**
   * Create new instance of R3Connection
   * @param {R3Connection.Params} data [description]
   */
  constructor(data) {
    this.data_ = data || {
      controller: '',
      ms1_address: '',
      ms1_baud_rate: 115200,
      zones: []
    }

    if (!this.data_.ms1_baud_rate) { this.data_.ms1_baud_rate = 115200 }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }

  /** @type {string} */
  get ms1_address() { return this.data_.ms1_address }

  /** @type {object[]} */
  get zones() { return this.data_.zones }

  /** @type {number} */
  get ms1_baud_rate() { return this.data_.ms1_baud_rate }

  // Setters

  /** @type {string} */
  set controller(value) { this.data_.controller = value }

  /** @type {string} */
  set ms1_address(value) { this.data_.ms1_address = value }

  /** @type {object[]} */
  set zones(value) { this.data_.zones = value }

  /** @type {number} */
  set ms1_baud_rate(value) { this.data_.ms1_baud_rate = value }
}

export default R3Connection
