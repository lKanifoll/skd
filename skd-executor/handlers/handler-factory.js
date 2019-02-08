const path = require('path')
const HwHandler = require(path.join(__dirname, './hw-handler'))
const AccessHandler = require(path.join(__dirname, './access-handler'))

class HandlerFactory {
  constructor(mqttClient) {
    this.nextRequestId_ = 0
    this.handlersMap_ = {},
    this.mqttClient_ = mqttClient
  }

  removeHandler(requestId) {
    let str = requestId
    if (typeof requestId !== 'String') { str = requestId.toString() }

    delete this.handlersMap_[str]
  }

  getHandler(requestId) {
    if (requestId === undefined) {
      return this.createNew()
    } else {
      const handler = this.handlersMap_[requestId.toString()]
      return new AccessHandler(handler)
    }
  }

  createNew() {
    const handler = new HwHandler(this.nextRequestId_.toString(), this.mqttClient_)
    const requestId = this.nextRequestId_.toString()
    this.handlersMap_[requestId] = handler
    ++this.nextRequestId_

    // Set handler life timeout
    setTimeout(() => {
      delete this.handlersMap_[requestId]
    }, 5000)

    return handler
  }
}

module.exports = HandlerFactory
