/**
 * UserNotificationModel module
 * @module models/user-notification
 * @see UserNotificationModel
 * @see DeviceModel
 * @see SubdeviceModel
 * @see BasicModel
 */

import BasicModel from './basic-model'

/**
 * @class UserNotificatoinModel implements user defined notification
 * @alias UserNotificationModel
 * @see DeviceModel
 * @see SubdeviceModel
 * @see BasicModel
 */
class UserNotificationModel extends BasicModel {
  /**
   * One of INFO, WARN, ALERT
   * @typedef UserNotificationModel.NotificationType
   * @type {string}
   */

  /**
   * One of NC, NO
   * @typedef UserNotificationModel.SensorType
   * @type {string}
   */

  /**
   * @typedef UserNotificationModel.UserNotificationParams
   * @type {object}
   * @property {string} uuid                                              - UUID
   * @property {UserNotificationModel.SensorType}                         - sensor type
   * @property {UserNotificationModel.NotificationType} notification_type   - type of notification generated on input signal up
   * @property {string} state_description                                 - state description on sensor triggered
   * @property {string[]} signal_input_devices                            - array of connected input subdevices in format: <device_uuid>:<subdevice_address>
   * @property {number} [error_code]                                      - notification error code
   * @property {string} [guarded_access_point]                            - guarded access point as notification condition
   * @see DeviceModel
   * @see SubdeviceModel
   */

  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/notification_events/user_defined_notifications' }

  /**
   * Create new user defined notification instance
   * @param {UserNotificationModel.UserNotificationParams} data - raw json data
   */
  constructor(data) {
    super(data)
    if (!data) {
      this.data_ = {
        ...this.data_,
        sensor_type: 'NC',
        notification_type: 'ALERT',
        error_code: 4001,
        state_description: '',
        signal_input_devices: []
      }
    }

    this.subdevices_ = []
    this.conditional_ = !!this.data_.guarded_access_point

    this.generateTextClass()
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {UserNotificationModel.NotificationType} */
  get sensor_type() { return this.data_.sensor_type }

  /** @type {UserNotificationModel.NotificationType} */
  get notification_type() { return this.data_.notification_type }

  /** @type {number} */
  get error_code() { return this.data_.error_code }

  /** @type {string} */
  get state_description() { return this.data_.state_description }

  /** @type {string[]} */
  get subdevices() { return this.subdevices_ }

  /** @type {string} */
  get text_class() { return this.textClass_ }

  /** @type {string} */
  get description() { return `Норма <-> ${this.state_description} (код ${this.error_code})` }

  /** @type {string} */
  get access_point() { return this.data_.guarded_access_point }

  /** @type {boolean} */
  get conditional() { return this.conditional_ }

  /** @type {string} */
  set sensor_type(value) { this.data_.sensor_type = value }

  /** @type {string} */
  set notification_type(value) {
    this.data_.notification_type = value
    this.generateTextClass()
  }

  /** @type {string} */
  set state_description(value) { this.data_.state_description = value }

  /** @type {number} */
  set error_code(value) { this.data_.error_code = value; if (!value) { delete this.data_.error_code } }

  /** @type {string} */
  set access_point(value) {
    if (!value) {
      delete this.data_.guarded_access_point
      this.conditional_ = false
    } else {
      this.data_.guarded_access_point = value
      this.conditional_ = true
    }
  }

  /** @type {boolean} */
  set conditional(value) {
    if (!value) {
      delete this.data_.guarded_access_point
      this.conditional_ = false
    } else {
      this.data_.guarded_access_point = ''
      this.conditional_ = true
    }
  }

  /**
   * Generate array of signal subdevices populated with SubdeviceModel instances
   * @param  {DeviceModel} devices - all available devices
   */
  setupDevices(devices) {
    devices.forEach(device => {
      device.subdevices.forEach(sub => {
        if (this.data_.signal_input_devices.find(item => item === `${device.uuid}:${sub.address}`)) {
          this.subdevices_.push(sub)
        }
      })
    })

    // Filter non-existent devices
    const tmp = this.data_.signal_input_devices
    this.data_.signal_input_devices = []
    tmp.forEach(id => {
      if (this.subdevices_.find(sub => `${sub.device.uuid}:${sub.address}` === id)) {
        this.data_.signal_input_devices.push(id)
      }
    })
  }

  /**
   * Add signal subdevice
   * @param {SubdeviceModel} subdevice
   */
  addSubdevice(subdevice) {
    if (!this.subdevices_.find(sub => sub.id === subdevice.id)) {
      this.subdevices_.push(subdevice)
      this.data_.signal_input_devices.push(`${subdevice.device.uuid}:${subdevice.address}`)
      subdevice.notification = this.uuid
    }
  }

  /**
   * Remove signal subdevice
   * @param {SubdeviceModel} subdevice
   */
  removeSubdevice(subdevice) {
    this.subdevices_ = this.subdevices_.filter(sub => sub.id !== subdevice.id)
    this.data_.signal_input_devices = this.data_.signal_input_devices.filter(id => id !== `${subdevice.device.uuid}:${subdevice.address}`)
    subdevice.notification = ''
  }

  /**
   * Check if specified subdevice in signal list
   * @param  {SubdeviceModel}  sub - subdevice to search for
   * @return {Boolean}     true/false
   */
  hasSubdevice(sub) {
    return this.subdevices_.find(item => item.id === sub.id)
  }

  /**
   * Generate text colors depending on notification types
   */
  generateTextClass() {
    switch (this.notification_type) {
      case 'INFO': this.textClass_ = 'text-primary'; break
      case 'WARN': this.textClass_ = 'text-warning'; break
      case 'ALERT': this.textClass_ = 'text-danger'; break
      default: break
    }
  }
}

export default UserNotificationModel
