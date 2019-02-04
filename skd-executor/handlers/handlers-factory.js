const path = require('path')
const HwHandler = require(path.join(__dirname, './hw-handler'))

class HandlersFactory {
  constructor() {
    this.nextRequestId_ = 0
    this.handlersMap_ = {}
  }

  getHandler(event, requestId) {
    if (requestId === undefined) {
      return this.createNew()
    } else {
      const handler = this.requestsMap[requestId.toString()]
      if (handler !== undefined) { return handler }
      else { this.createNew() }
    }
  }

  createNew() {
    const handler = new AccessHandler(this.nextRequestId_.toString())
    this.handlersMap_[this.nextRequestId_.toString()] = handler
    ++this.nextRequestId_
    return handler
  }
}

module.exports = HandlersFactory
