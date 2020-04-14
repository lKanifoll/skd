const path = require('path')
const intel = require('intel')
const { DateTime } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifPullPointManager = require(path.join(__dirname, './onvif-pull-point-manager'))

const log = intel.getLogger('REST.ONVIF.EVENT')
let OnvifHandler = null

class OnvifEventHandler {
  static register(IOnvifHandler, service) {
    OnvifHandler = IOnvifHandler
    const methods = ['CreatePullPointSubscription']
    methods.forEach(method => service[method] = OnvifEventHandler[method])
  }

  static addSoapHeader(methodName) {
    if (methodName === 'CreatePullPointSubscription') {
      return { Action: {
        attributes: { xmlns: 'http://www.w3.org/2005/08/addressing' },
        '$value': 'http://www.onvif.org/ver10/events/wsdl/EventPortType/CreatePullPointSubscriptionResponse'
      }}
    }

    return null
  }

  static CreatePullPointSubscription(args) {
    log.warn(`Got CreatePullPointSubscription for: ${JSON.stringify(args)}`)

    const point = OnvifPullPointManager.createNew()

    return {
      attributes: {
        'xmlns:wsnt': 'http://docs.oasis-open.org/wsn/b-2',
        'xmlns:wsa': 'http://www.w3.org/2005/08/addressing',
        xmlns: ONVIF.WSDL_ONVIF_EVENTS
      },
      SubscriptionReference: {
        'wsa:Address': OnvifHandler.generateXAddr('pull_point_subscription'),
        'wsa:ReferenceParameters': { 'PullPointId': point.id }
      },
      'wsnt:CurrentTime': DateTime.utc().toISO(),
      'wsnt:TerminationTime': DateTime.fromSeconds(point.expire).toUTC().toISO()
    }

    // throw {
    //   Fault: {
    //     Code: { Value: 'soap:Receiver', Subcode: { Value: 'ter:ActionNotSupported' } },
    //     Reason: { Text: { attributes: { 'xml:lang': 'en' }, '$value': 'Method not implemented yet' } } }
    // }
  }
}

module.exports = OnvifEventHandler
