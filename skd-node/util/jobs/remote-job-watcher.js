const EventEmitter = require('events')
const intel = require('intel')

class RemoteJobWatcher extends EventEmitter {
  constructor(type, id, controllers, options, timeoutSec) {
    super()
    this.log_ = intel.getLogger(`REST.REMOTE_JOB.${type}`)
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

    this.timer_ = setTimeout(() => this.onTimeout(), this.timeout_)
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

  onStatusUpdate(event) {
    this.statuses_[event.controller] = { ...event.status, status_ts: Date.now() }
    this.progress_ = Math.floor(this.controllers_.reduce((acc, ctl) => acc += this.statuses_[ctl].progress, 0)/this.controllers_.length)

    if (this.progress_ === 100 || this.controllers_.every(ctl => this.statuses_[ctl].status !== 'STARTED')) {
      this.status_ = 'COMPLETED'
      clearTimeout(this.timer_)
      this.emit('complete', this)
    }
  }

  onTimeout() {
    for (const ctl of this.controllers_) {
      if (Date.now() - this.statuses_[ctl].status_ts > this.timeout_) {
        const status = this.statuses_[ctl]
        status.status = 'FAILED'
        status.error = 'Превышено время ожидания ответа'
        this.log_.warn(`Timeout expired for job ${this.type_} ${this.id_} from ${ctl}`)
      }
    }

    this.status_ = 'COMPLETED'
    this.emit('complete', this)
  }
}

module.exports = RemoteJobWatcher