const intel = require('intel')
const EventEmitter = require('events')

class BasicJobImpl extends EventEmitter {
  static get TYPE() { return 'BASIC_IMPL' }

  static get NAME() { return 'Базовая реализация распределённой задачи' }

  constructor(id, options) {
    super()
    this.options_ = options
    this.id_ = id
    this.log_ = intel.getLogger(`REST.REMOTE_JOBS.${this.constructor.TYPE}.${this.id_}`)
    this.progress_ = 0
    this.startTs_ = 0
    this.stopTs_ = 0
    this.status_ = 'NEW'
    this.error_ = ''

    this.prgressTimer_ = setTimeout(() => this.updateProgress(), 5000)
  }

  get type() { return this.constructor.TYPE }
  get id() { return this.id_ }
  get progress() { return this.progress_ }
  get start_ts() { return this.startTs_ }
  get stop_ts() { return this.stopTs_ }
  get status() { return this.status_ }
  get error() { return this.error_ }

  start() {
    this.progress_ = 0
    this.startTs_ = Date.now()
    this.stopTs_ = 0
    this.status_ = 'STARTED'
    this.emit('statusChanged', this.status_, this)
  }

  stop() {
    this.stopTs_ = Date.now()
    this.status_ = 'STOPPED'
    this.error_ = 'Остановлено пользователем'
    this.emit('statusChanged', this.status_, this)
  }

  complete() {
    this.stopTs_ = Date.now()
    this.status_ = 'COMPLETED'
    this.progress_ = 100
    this.error_ = ''
    this.emit('statusChanged', this.status_, this)
  }

  fail(error) {
    this.stopTs_ = Date.now()
    this.status_ = 'FAILED'
    this.error_ = error
    this.emit('statusChanged', this.status_, this)
  }

  updateProgress() {
    this.emit('progressChanged', this.progress_, this)
  }
}

module.exports = BasicJobImpl