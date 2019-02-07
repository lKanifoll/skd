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
    delete this.handlersMap_[requestId]
  }

  getHandler(requestId) {
    if (requestId === undefined) {
      return this.createNew()
    } else {
      const handler = this.requestsMap[requestId.toString()]
      return new AccessHandler(handler)
    }
  }

  createNew() {
    const handler = new HwHandler(this.nextRequestId_.toString(), this.mqttClient_)
    this.handlersMap_[this.nextRequestId_.toString()] = handler
    ++this.nextRequestId_
    return handler
  }
}

module.exports = HandlerFactory
