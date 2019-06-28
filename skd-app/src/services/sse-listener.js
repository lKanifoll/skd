'use strict'

class SseListener {
  constructor() {
    this.subsCount_ = 0
    this.subscribers_ = { log: [], access: [], audit: [], connect: [], error: [] }
    this.source_ = null
  }

  handleLog(event) {
    this.subscribers_.log.forEach(cb => cb(event.data))
  }

  handleAccess(event) {
    this.subscribers_.access.forEach(cb => cb(event.data))
  }

  handleAudit(event) {
    this.subscribers_.audit.forEach(cb => cb(event.data))
  }

  subscribe(path, cb) {
    if (this.source_ === null) {
      this.source_ = new EventSource('/sse')
      this.source_.addEventListener('log', event => this.handleLog(event))
      this.source_.addEventListener('access', event => this.handleAccess(event))
      this.source_.addEventListener('audit', event => this.handleAudit(event))
      this.source_.onerror = () => {
        this.subscribers_.error.forEach(subCb => subCb(new Error('Разрыв соединения')))
      }
      this.source_.onopen = () => {
        this.subscribers_.connect.forEach(subCb => subCb())
      }
    }

    const subs = this.subscribers_[path]
    if (subs.some(item => item === cb)) { return }

    subs.push(cb)
    this.subsCount_++
  }

  unsubscribe(path, cb) {
    let subs = this.subscribers_[path]
    const length = subs.length
    subs = subs.filter(item => item !== cb)

    if (subs.length === length) { return }
    this.subscribers_[path] = subs

    this.subsCount_--
    if (this.subsCount_ === 0) {
      this.source_.close()
      this.source_ = null
    }
  }
}

const listener = new SseListener()

export default listener
