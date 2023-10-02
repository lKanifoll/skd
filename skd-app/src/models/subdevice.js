/**
 * Subdevice model implementation module
 * @module models/subdevice
 * @see SubdeviceModel
 * @see DeviceModel
 * @see AccessPointModel
 */

/**
 * Get type name
 * @param  {string} type - subdevice type
 * @return {string}      type name
 */
function typeToName(type) {
  switch (type) {
    case 'reader': return 'считыватель'
    case 'lock': return 'реле'
    case 'enclosure': return 'контроль вскрытия корпуса'
    default: return 'датчик'
  }
}

/**
 * @class SubdeviceModel implements DeviceModel subdevice model
 * @alias SubdeviceModel
 */
class SubdeviceModel {
  /**
   * @typedef SubdeviceModel.SubdeviceParameters
   * @type {object}
   * @property {string}  address      - subdevice address (with device address prefix)
   * @property {string}  type         - subdevice type
   * @property {boolean} control      - subdevice line notify control
   * @property {string}  name         - subdevice name
   * @property {string}  notification - subdevice notification
   * @property {string}  is_in_use    - subdevice is_in_use
   * @property {string}  state        - subdevice state
   * @property {string}  error_status - subdevice error_status
   * @property {string}  access_point - access point UUID of which subdevice is a part of
   */

  /**
   * Create new subdevice model instance
   * @param {SubdeviceModel.SubdeviceParameters} data   subdevice parameters
   * @param {DeviceModel} device - reference to host device
   */
  constructor(data, device) {
    this.data_ = data
    this.device_ = device
  }

  /** @type {SubdeviceModel.SubdeviceParameters} */
  get data() { return this.data_ }

  /** @type {string} */
  get id() { return `${this.device_.uuid}:${this.data_.address}` }

  /** @type {string} */
  get type() { return this.data_.type }

  /** @type {boolean} */
  get control() { return this.data_.control }

  /** @type {string} */
  get type_name() { return typeToName(this.data_.type) }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get address() { return this.data_.address }

  /** @type {string} */
  get access_point() { return this.data_.access_point }

  /** @type {string} */
  get description() { return `${this.device_.name} -> ${this.data_.name} (адрес ${this.data_.address})` }

  /** @type {string|undefined} */
  get error_status() { return this.data_.error_status }

  /** @type {DeviceModel} */
  get device() { return this.device_ }

  /** @type {string} */
  get controller() { return this.device_.controller }

  /** @type {string} */
  get notification() { return this.data_.notification }

  /** @type {string} */
  get state() { return this.data_.state }

  /** @type {string} */
  get is_in_use() { return this.data_.is_in_use }

  /** @type {string} */
  get actual_state() { return this.data_.actual_state }

  /** @type {string} */
  get status() { return this.data_.status }
  // Setters

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {boolean} */
  set control(value) { this.data_.control = value }

  /** @type {string} */
  set access_point(value) { this.data_.access_point = value }

  /** @type {string} */
  set notification(value) { this.data_.notification = value }

  /** @type {string} */
  set actual_state(value) { this.data_.actual_state = value }

  /**
   * In supplied array of subdevices find subdevice with the same address and type
   * @param  {SubdeviceModel[]} subdevices - array of subdevices to search in
   * @return {number}            index of first equal subdevice or -1
   */
  findEqual(subdevices) {
    for (let i = 0; i < subdevices.length; ++i) {
      if (this.address === subdevices[i].address && this.type === subdevices[i].type) {
        return i
      }
    }

    return -1
  }
}

export default SubdeviceModel
