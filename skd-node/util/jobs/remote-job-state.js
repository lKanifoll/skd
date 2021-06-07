
class RemoteJobState {
  constructor(type, id, controllers, options) {
    this.type_ = type,
    this.id_ = id,
    this.controllers_ = controllers
    this.options_ = options

    this.timer_ = null
    this.statuses_ = {}
    this.status_ = 'STARTED'
    this.progress_ = 0
    this.startTs_ = Date.now()

    controllers.forEach(ctl => this.statuses_[ctl] = { status: 'NEW', progress: 0 })
  }

  get id() { return this.id_ }
  get type() { return this.type_ }
  get progress() { return this.progress_ }
  get complete() { return this.status_ === 'COMPLETED' }

  onStatusUpdate(event) {
    this.statuses_[event.controller] = { ...event.status }
    this.progress_ = Math.floor(this.controllers_.reduce((acc, ctl) => acc += this.statuses_[ctl].progress, 0)/this.controllers_.length)

    if (this.progress_ === 100 || controllers.every(ctl => controllers[ctl].status !== 'STARTED')) {
      this.status_ = 'COMPLETED'
    }
  }
}

module.exports = RemoteJobState