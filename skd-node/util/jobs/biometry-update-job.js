const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const BasicJobImpl = require(path.join(__dirname, './basic-job-impl'))

const CMD_TOPIC = `/${config.serial}${config.biometry_update_cmd}`
const EVENTS_TOPIC = `/${config.serial}${config.biometry}`

class BiometryUpdateJob extends BasicJobImpl {
  /** @type {string} */
  static get TYPE() { 'BIOMETRY_UPDATE' }

  /** @type {string} */
  static get NAME() { return 'Обновление баз данных биометрических считывателей' }

  constructor(id, options) {
    super(id, options)
    this.devStatuses_ = {}
    this.client_ = mqtt.connect(config.mqtt_server)

    this.setupMqttClient()
  }

  get details() { return this.devStatuses_ }

  setupMqttClient() {
    this.client_.on('connect', () => {
      this.client_.subscribe(EVENTS_TOPIC, err => {
        if (err) {
          this.log_.error(`Error subscribing to events topic: ${err.message}`)
          this.fail('Ошибка продключения к шине данных')
        } else {
          this.log_.info('Successfully connected to MQTT client')
        }
      })
    })

    this.client_.on('message', (_topic, message) => this.onMqttMessage(message))
  }

  onMqttMessage(message) {
    try {
      const event = JSON.parse(message)

      if ('device_uuid' in event) {
        // Update status
        this.devStatuses_[device_uuid] = {
          status: event.status,
          progress: event.progress,
          stage: event.stage,
          error_status: event.error_status
        }

        this.updateProgress()

        // Check if all updated
        if (status === 'STOPPED') {
          if (Object.keys(this.devStatuses_).every(dev => this.devStatuses_[dev].status === 'STOPPED')) {
            this.complete()
          }
        }
      } else {
        if (status === 'STOPPED') {
          Object.keys(this.devStatuses_).forEach(dev => {
            this.devStatuses_[dev].status = 'STOPPED'
          })
          this.complete()
        }
      }

    } catch (err) {
      this.log_.error(`Error handling biometry event message: ${err.message}`)
    }
  }

  updateProgress() {
    const devs = Object.keys(this.devStatuses_)
    const all = devs.reduce((acc, dev) => (acc += this.devStatuses_[dev].progress), 0)
    this.progress_ = all/devs.length
    this.emit('progressChanged', this.progress_, this)
  }

  start() {
    this.client_.publish(CMD_TOPIC, JSON.stringify({ type: 'START' }), { qos: 2 })
    super.start()
  }

  finalize() {
    this.client_.end()
    this.client_ = null
    super.finalize()
  }
}
