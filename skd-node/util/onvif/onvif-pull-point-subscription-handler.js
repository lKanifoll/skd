const intel = require('intel')
const path = require('path')
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifPullPointManager = require(path.join(__dirname, './onvif-pull-point-manager'))

const log = intel.getLogger('REST.ONVIF.PULL_POINT')

class OnvifPullPointSubscriptionHandler {
  static register(_IOnvifHandler, service) {
    const methods = ['Unsubscribe']
    methods.forEach(method => service[method] = OnvifPullPointSubscriptionHandler[method])
  }

  static addSoapHeader(methodName) {
    if (methodName === 'Unsubscribe') {
      return { Action: {
        attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
        '$value': 'http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/UnsubscribeResponse'
      }}
    }
  }

  static Unsubscribe(_args, _cb, header) {
    const prop = header.PullPointId
    const id = typeof prop === 'object' ? prop['$value'] : prop

    log.info(`Removing pull point ${id}`)
    OnvifPullPointManager.remove(id)
    return { attributes: { xmlns: ONVIF.WSBN_URL } }
  }
}

module.exports = OnvifPullPointSubscriptionHandler
