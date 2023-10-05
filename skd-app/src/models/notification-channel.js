import BasicModel from './basic-model'

class NotificationChannel extends BasicModel {
  constructor(data) {
    super(data)
    Object.entries(NotificationChannel.DEFAULT_FIELDS)
      .forEach(([key, value]) => {
        this.data_[key] = (data && data[key]) || value
      })
  }

  static get DEFAULT_FIELDS() {
    return {
      name: '', type: 'TELEGRAM', controller: '', token: '', botName: ''
    }
  }

  // Getters
  get name() { return this.data_.name }

  get type() { return this.data_.type }

  get controller() { return this.data_.controller }

  get botName() { return this.data_.botName }

  get token() { return this.data_.token }

  // Setters
  set name(value) { this.data_.name = value }

  set botName(value) { this.data_.botName = value }

  set controller(value) { this.data_.controller = value }

  set type(value) { this.data_.type = value }

  set token(value) { this.data_.token = value }

  /**
   * Model API base path
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/notification_channels' }
}

export default NotificationChannel
