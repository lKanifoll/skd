'use strict'

class SseListener {
  constructor() {
    this.subsCount_ = 0
    this.subscribers_ = { log: [], event: [], connect: [], error: [] }
    this.source_ = null
  }

  handleLog(event) {
    this.subscribers_.log.forEach(cb => cb(event.data))
  }

  handleEvent(event) {
    this.subscribers_.event.forEach(cb => cb(event.data))
  }

  subscribe(path, cb) {
    if (this.source_ === null) {
      this.source_ = new EventSource('/sse')
      this.source_.addEventListener('log', () => this.handleLog(event))
      this.source_.addEventListener('event', () => this.handleEvent(event))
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
    this.subscribers_[path] = this.subscribers_[path].filter(item => item === cb)

    if (this.subsCount_ === 1) {
      this.subsCount_--
      this.source_.close()
      this.source_ = null
    }
  }
}

const listener = new SseListener()

export default listener
