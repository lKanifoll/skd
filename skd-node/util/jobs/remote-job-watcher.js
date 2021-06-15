/**
 * Remote job watcher module
 * @module util/jobs/remote-job-watcher
 * @see RemoteJobWatcher
 */

const EventEmitter = require('events')
const intel = require('intel')

/**
 * @class RemoteJobWatcher implements remote job watcher
 * @alias RemoteJobWatcher
 */
class RemoteJobWatcher extends EventEmitter {

  /**
   * Create new instance of RemoteJobWatcher
   * @param {string} type          - remote job type
   * @param {string} id            - remote job unique id
   * @param {string[]} controllers - controllers on which job executed
   * @param {object} options       - job parameters
   * @param {number} timeoutSec    - job status update timeout in seconds
   */
  constructor(type, id, controllers, options, timeoutSec) {
    super()
    this.log_ = intel.getLogger(`REST.REMOTE_JOBS.WATCHER.${type}`)
    this.type_ = type,
    this.id_ = id,
    this.controllers_ = controllers
    this.options_ = options
    this.timeout_ = timeoutSec*1000

    this.timer_ = null
    this.statuses_ = {}
    this.status_ = 'STARTED'
    this.progress_ = 0
    this.startTs_ = Date.now()

    controllers.forEach(ctl => this.statuses_[ctl] = { status: 'NEW', progress: 0, status_ts: Date.now() })

    this.timer_ = setInterval(() => this.onTimeout(), this.timeout_)
  }

  /** @type {string} */
  get id() { return this.id_ }
  /** @type {string} */
  get type() { return this.type_ }
  /** @type {number} */
  get progress() { return this.progress_ }
  /** @type {string} */
  get status() { return this.status_ }
  /** @type {object} */
  get complete_status() { return this.statuses_ }
  /** @type {boolean} */
  get complete() { return this.status_ === 'COMPLETED' }

  /**
   * Handle remote job status update
   * @param {object} event - remote job ctl protocol status message
   */
  onStatusUpdate(event) {
    this.statuses_[event.controller] = { ...event.status, status_ts: Date.now() }
    this.progress_ = Math.floor(this.controllers_.reduce((acc, ctl) => acc += this.statuses_[ctl].progress, 0)/this.controllers_.length)

    if (event.status.status === 'FAILED') { this.log_.warn(`Remote job ${this.type} ${this.id} failed on ${event.controller}`) }

    if (this.progress_ === 100 || this.controllers_.every(ctl => this.statuses_[ctl].status !== 'STARTED')) {
      this.progress_ = 100
      this.status_ = 'COMPLETED'
      clearInterval(this.timer_)
      this.emit('complete', this)
    }
  }

  /**
   * Handle remote job
   */
  onTimeout() {
    let stopped = 0
    for (const ctl of this.controllers_) {
      const stat = this.statuses_[ctl]
      if (stat.status === 'STARTED' && Date.now() - stat.status_ts > this.timeout_) {
        const status = stat
        status.status = 'FAILED'
        status.error = 'Превышено время ожидания ответа'
        this.log_.warn(`Timeout expired for job ${this.type_} ${this.id_} from ${ctl}`)
      }

      if (stat.status !== 'STARTED') { ++stopped }
    }

    if (stopped === this.controllers_.length) {
      this.status_ = 'COMPLETED'
      clearInterval(this.timer_)
      this.emit('complete', this)
    }
  }
}

module.exports = RemoteJobWatcher