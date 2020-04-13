// const path = require('path')
const intel = require('intel')
// const ONVIF = require(path.join(__dirname, './onvif-common'))

const log = intel.getLogger('REST.ONVIF.EVENTS')

class OnvifEventsHandler {
  static register(_OnvifHandler, service) {
    const methods = ['CreatePullPointSubscription']
    methods.forEach(method => service[method] = OnvifEventsHandler[method])
  }

  static CreatePullPointSubscription(args) {
    log.warn(`Got CreatePullPointSubscription for: ${JSON.stringify(args)}`)

    throw {
      Fault: {
        Code: { Value: 'soap:Receiver', Subcode: { Value: 'ter:ActionNotSupported' } },
        Reason: { Text: { attributes: { 'xml:lang': 'en' }, '$value': 'Method not implemented yet' } } }
    }
  }
}

module.exports = OnvifEventsHandler
