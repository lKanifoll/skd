class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status_ = status
  }

  get status() { return this.status_}

  set status(value) { this.status_ = value }
}

module.exports = RequestError
