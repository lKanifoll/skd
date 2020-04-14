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

  static Unsubscribe(args, _cb, header) {
    log.warn(`Got Unsubscribe for: ${JSON.stringify(header)}`)

    OnvifPullPointManager.remove(args.SubscriptionReference.ReferenceParameters.PullPointId)
    // const id = args.SubscriptionReference.ReferenceParameters.PullPointId
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS } }
  }
}

module.exports = OnvifPullPointSubscriptionHandler
