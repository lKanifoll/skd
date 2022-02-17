import R3Zone from './r3-zone'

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
    this.data_ = {
      controller: data?.controller || '',
      ms1_address: data?.ms1_address || '',
      ms1_baud_rate: data?.ms1_baud_rate || 115200,
      zones: data?.zones?.map(zoneData => new R3Zone(zoneData)) || []
    }

    this.onchange_ = null
    /** message to show unsaved changes */
    this.message = ''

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

  get data() { return this.data_ }

  // Setters

  /** @type {string} */
  set controller(value) {
    this.data_.controller = value
    if (this.onchange_) { this.onchange_() }
  }

  /** @type {string} */
  set ms1_address(value) {
    this.data_.ms1_address = value
    if (this.onchange_) { this.onchange_() }
  }

  /** @type {object[]} */
  set zones(value) {
    this.data_.zones = value.map(zoneData => new R3Zone(zoneData))
    if (this.onchange_) { this.onchange_() }
  }

  /** @type {number} */
  set ms1_baud_rate(value) {
    this.data_.ms1_baud_rate = value
    if (this.onchange_) { this.onchange_() }
  }

  /** @param callback {function} */
  onchange(callback) {
    this.onchange_ = callback
  }

  /** @param zoneId {number} */
  getZone(zoneId) {
    return this.data_.zones.find(zoneModel => zoneModel.id === zoneId)
  }

  /** @param zone {object} */
  addZone(zone) {
    this.data_.zones.push(new R3Zone(zone))
    if (this.onchange_) { this.onchange_() }
  }

  /** @param zoneId {number} */
  removeZone(zoneId) {
    const zones = this.data_.zones
    const zoneIndex = zones.findIndex(zone => zone.id === zoneId)
    // if (zoneIndex < 0) { throw new Error('Trying to delete non-existent R3 zone') }
    if (zoneIndex < 0) return
    zones.splice(zoneIndex, 1)
    if (this.onchange_) { this.onchange_() }
  }

  /**
   * @param zoneId {number}
   * @param accessPointUuid {string} */
  addAccessPoint(zoneId, accessPointUuid) {
    const zone = this.getZone(zoneId)
    zone.addAccessPoint(accessPointUuid)
    if (this.onchange_) { this.onchange_() }
  }

  /**
   * @param zoneId {number}
   * @param accessPointUuid {string} */
  removeAccessPoint(zoneId, accessPointUuid) {
    const zone = this.getZone(zoneId)
    zone.removeAccessPoint(accessPointUuid)
    if (this.onchange_) { this.onchange_() }
  }

  sortZones() {
    this.data_.zones.sort((a, b) => a.id - b.id)
  }
}

export default R3Connection
