import { EventSourcePolyfill } from 'event-source-polyfill'
import AuthService from './auth'

class SseListener {
  constructor() {
    this.subsCount_ = 0
    this.subscribers_ = {
      log: [],
      access: [],
      audit: [],
      notification: [],
      alerts: [],
      failure: [],
      hardware: [],
      connect: [],
      error: [],
      biometry_update: [],
      staff_biometry: [],
      sensor_state_update: []
    }
    this.source_ = null
  }

  handleLog(event) { this.subscribers_.log.forEach(cb => cb(event.data)) }

  handleAccess(event) { this.subscribers_.access.forEach(cb => cb(event.data)) }

  handleAudit(event) { this.subscribers_.audit.forEach(cb => cb(event.data)) }

  handleNotification(event) { this.subscribers_.notification.forEach(cb => cb(event.data)) }

  handleAlerts(event) { this.subscribers_.alerts.forEach(cb => cb(event.data)) }

  handleFailure(event) { this.subscribers_.failure.forEach(cb => cb(event.data)) }

  handleHardware(event) { this.subscribers_.hardware.forEach(cb => cb(event.data)) }

  handleBiometryUpdate(event) { this.subscribers_.biometry_update.forEach(cb => cb(event.data)) }

  handleStaffBiometry(event) { this.subscribers_.staff_biometry.forEach(cb => cb(event.data)) }

  handleSensors(event) { this.subscribers_.sensor_state_update.forEach(cb => cb(event.data)) }

  subscribe(path, cb) {
    if (this.source_ === null) {
      this.source_ = new EventSourcePolyfill('/sse', { headers: { Authorization: `Bearer ${AuthService.token}` } })
      this.source_.addEventListener('biometry_update', event => this.handleBiometryUpdate(event))
      this.source_.addEventListener('staff_biometry', event => this.handleStaffBiometry(event))
      this.source_.addEventListener('log', event => this.handleLog(event))
      this.source_.addEventListener('access', event => this.handleAccess(event))
      this.source_.addEventListener('audit', event => this.handleAudit(event))
      this.source_.addEventListener('notification', event => this.handleNotification(event))
      this.source_.addEventListener('alerts', event => this.handleAlerts(event))
      this.source_.addEventListener('failure', event => this.handleFailure(event))
      this.source_.addEventListener('hardware', event => this.handleHardware(event))
      this.source_.addEventListener('sensor_state_update', event => this.handleSensors(event))
      this.source_.onerror = () => {
        this.subscribers_.error.forEach(subCb => subCb(new Error('Разрыв соединения')))
      }
      this.source_.onopen = () => {
        this.subscribers_.connect.forEach(subCb => subCb())
      }
    }

    let subs = this.subscribers_[path]
    if (!subs) {
      this.source_.addEventListener(path, event => cb(event.data))
      subs = []
      this.subscribers_[path] = subs
    }

    if (subs.some(item => item === cb)) { return }

    subs.push(cb)
    ++this.subsCount_
  }

  unsubscribe(path, cb) {
    let subs = this.subscribers_[path]
    const { length } = subs
    subs = subs.filter(item => item !== cb)

    if (subs.length === length) { return }
    this.subscribers_[path] = subs

    --this.subsCount_
    if (this.subsCount_ === 0) {
      this.source_.close()
      this.source_ = null
    }
  }
}

const listener = new SseListener()

export default listener
