/**
 * Biometry update job module
 * @module util/jobs/biometry-update-job
 * @see BasicJobImpl
 * @see BiometryUpdateJob
 * @see RemoteJobsCtl
 */

const path = require('path')
const mqtt = require('mqtt')
const config = require('config')
const BasicJobImpl = require(path.join(__dirname, './basic-job-impl'))

const CMD_TOPIC = `/${config.serial}${config.biometry_update_cmd}`
const EVENTS_TOPIC = `/${config.serial}${config.biometry_update_events}`
const STATUS_TIMEOUT_MS = 15000

/**
 * @class BiometryUpdateJob implements biometry readers data base update job
 * @alias BiometryUpdateJob
 */
class BiometryUpdateJob extends BasicJobImpl {

  /**
   * Map: deivce_uuid -> device update status
   * @typedef BiometryUpdateJob.Details
   * @type {object}
   */

  /** @type {string} */
  static get TYPE() { return 'BIOMETRY_UPDATE' }

  /** @type {string} */
  static get NAME() { return 'Обновление баз данных биометрических считывателей' }

  /**
   * Create new instance of BiometryUpdateJob
   * @param {string} id      - job unique id
   * @param {object} options - job parameters
   */
  constructor(id, options) {
    super(id, options)
    this.devStatuses_ = {}
    this.client_ = mqtt.connect(config.mqtt_server)

    this.setupMqttClient()
  }

  /** @type {BiometryUpdateJob.Details} */
  get details() { return this.devStatuses_ }

  /**
   * Subscribe to MQTT biometry update control topics
   */
  setupMqttClient() {
    this.client_.on('connect', () => {
      this.client_.subscribe(EVENTS_TOPIC, err => {
        if (err) {
          this.log_.error(`Error subscribing to events topic: ${err.message}`)
          this.fail('Ошибка продключения к шине данных')
        } else {
          this.log_.debug('Successfully connected to MQTT client')
        }
      })
    })

    this.client_.on('message', (_topic, message) => this.onMqttMessage(message))
  }

  /**
   * Handle biometry update control message
   * @param {Byte[]} message
   */
  onMqttMessage(message) {
    try {
      const event = JSON.parse(message)

      clearTimeout(this.timer_)
      this.timer_ = setTimeout(() => this.onUpdateTimeout(), STATUS_TIMEOUT_MS)

      if ('device_uuid' in event) {
        // Update status
        this.devStatuses_[event.device_uuid] = {
          status: event.status,
          progress: event.progress,
          stage: event.stage,
          error_status: event.error_status
        }

        this.updateProgress()

        // Check if all updated
        if (event.status === 'STOPPED') {
          if (Object.keys(this.devStatuses_).every(dev => this.devStatuses_[dev].status === 'STOPPED')) {
            this.complete()
          }
        }
      } else {
        if (event.status === 'STOPPED') {
          Object.keys(this.devStatuses_).forEach(dev => {
            const stat = this.devStatuses_[dev]
            stat.status = 'STOPPED'
            if (!this.devStatuses_[dev].error_status) { this.devStatuses_[dev].progress = 100 }
          })
          this.complete()
        }
      }

    } catch (err) {
      this.log_.error(`Error handling biometry event message: ${err.message}`)
    }
  }

  /**
   * Update execution progress
   */
  updateProgress() {
    const devs = Object.keys(this.devStatuses_)
    const all = devs.reduce((acc, dev) => (acc += this.devStatuses_[dev].progress), 0)
    this.progress_ = Math.floor(all/devs.length) || 1
    this.emit('progressChanged', this.progress_, this)
  }

  onUpdateTimeout() {
    this.timer_ = null
    this.fail('Превышено время ожидания ответа от считывателей')
  }

  /**
   * Start job execution
   */
  start() {
    super.start()
    this.client_.publish(CMD_TOPIC, JSON.stringify({ type: 'START' }), { qos: 2 })
    this.timer_ = setTimeout(() => this.onUpdateTimeout(), STATUS_TIMEOUT_MS)
  }

  /**
   * Finalize job execution
   */
  finalize() {
    clearTimeout(this.timer_)
    this.timer_ = null
    if (this.client_) {
      this.client_.end()
      this.client_ = null
    }
    super.finalize()
  }
}

module.exports = BiometryUpdateJob