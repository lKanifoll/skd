const path = require('path')
const HwHandler = require(path.join(__dirname, './hw-handler'))
const AccessHandler = require(path.join(__dirname, './access-handler'))

const handlersMap_ = {}
let nextRequestId_ = 0

class HandlerFactory {
  constructor(mqttClient) {
    this.mqttClient_ = mqttClient
  }

  static removeHandler(requestId) {
    let str = requestId
    if (typeof requestId !== 'String') { str = requestId.toString() }

    delete handlersMap_[str]
  }

  getHandler(requestId) {
    if (requestId === undefined) {
      return this.createNew()
    } else {
      const handler = handlersMap_[requestId.toString()]
      return new AccessHandler(handler)
    }
  }

  createNew() {
    const handler = new HwHandler(nextRequestId_.toString(), this.mqttClient_)
    const requestId = nextRequestId_.toString()
    handlersMap_[requestId] = handler
    ++nextRequestId_

    // Set handler life timeout
    setTimeout(() => {
      delete handlersMap_[requestId]
    }, 5000)

    return handler
  }
}

module.exports = HandlerFactory
