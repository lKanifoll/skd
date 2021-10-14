/**
 * Basic remote job implementation module
 * @module util/jobs/basic-job-impl
 * @see BasicJobImpl
 * @see RemoteJobsCtl
 */

const intel = require('intel')
const EventEmitter = require('events')

/**
 * Generate statusChanged and progressChanged events
 * @class BasicJobImpl implemets basic parts of remote job implementations
 * @alias BasicJobImpl
 */
class BasicJobImpl extends EventEmitter {
  /**
   * Job type, MUST be reimplemented in derived classes
   * @type {string}
   * @readonly
   */
  static get TYPE() { return 'BASIC_IMPL' }

  /**
   * Job human readable description, MUST be reimplemented in derived classes
   * @type {string}
   * @readonly
   */
  static get NAME() { return 'Базовая реализация распределённой задачи' }

  /**
   * Create new instance of BasicJobImpl
   * @param {string} id - job request id
   * @param {object} options - job parameters
   */
  constructor(id, options) {
    super()
    this.options_ = options
    this.id_ = id
    this.log_ = intel.getLogger(`REST.REMOTE_JOBS.${this.constructor.TYPE}`)
    this.progress_ = 0
    this.startTs_ = 0
    this.stopTs_ = 0
    this.status_ = 'NEW'
    this.error_ = ''

    this.progressTimer_ = null
  }

  /** @type {string} */
  get type() { return this.constructor.TYPE }

  /** @type {string} */
  get id() { return this.id_ }

  /** @type {number} */
  get progress() { return this.progress_ }

  /** @type {number} */
  get start_ts() { return this.startTs_ }

  /** @type {number} */
  get stop_ts() { return this.stopTs_ }

  /** @type {string} */
  get status() { return this.status_ }

  /** @type {string} */
  get error() { return this.error_ }

  /**
   * Start job execution
   */
  start() {
    this.progress_ = 0
    this.startTs_ = Date.now()
    this.stopTs_ = 0
    this.status_ = 'STARTED'
    this.emit('statusChanged', this.status_, this)
    this.progressTimer_ = setTimeout(() => this.autoUpdateProgress(), 5000)
  }

  /**
   * Cancel job
   */
  stop() {
    this.status_ = 'STOPPED'
    this.error_ = 'Остановлено пользователем'
    this.finalize()
  }

  /**
   * Complete job execuion
   */
  complete() {
    this.status_ = 'COMPLETED'
    this.progress_ = 100
    this.error_ = ''
    this.finalize()
  }

  /**
   * Fail job
   * @param {string} error - error description
   */
  fail(error) {
    this.status_ = 'FAILED'
    this.error_ = error
    this.finalize()
  }

  /**
   * Generate progress update event
   */
  autoUpdateProgress() {
    this.emit('progressChanged', this.progress_, this)
    if (this.status_ === 'STARTED') {
      this.progressTimer_ = setTimeout(() => this.autoUpdateProgress(), 5000)
    }
  }

  /**
   * Finalize job execution
   */
  finalize() {
    this.stopTs_ = Date.now()
    clearTimeout(this.progressTimer_)
    this.emit('statusChanged', this.status_, this)
  }
}

module.exports = BasicJobImpl