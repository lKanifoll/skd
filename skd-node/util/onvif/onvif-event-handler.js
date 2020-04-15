const path = require('path')
const intel = require('intel')
const { DateTime, Duration } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifPullPointManager = require(path.join(__dirname, './onvif-pull-point-manager'))

const log = intel.getLogger('REST.ONVIF.EVENT')
let OnvifHandler = null

class OnvifEventHandler {
  static register(IOnvifHandler, service) {
    OnvifHandler = IOnvifHandler
    const methods = ['CreatePullPointSubscription', 'GetEventProperties', 'GetServiceCapabilities']
    methods.forEach(method => service[method] = OnvifEventHandler[method])
  }

  static addSoapHeader(methodName) {
    switch (methodName) {
      case 'CreatePullPointSubscription': return { Action: {
          attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
          '$value': 'http://www.onvif.org/ver10/events/wsdl/EventPortType/CreatePullPointSubscriptionResponse'
        }}
      case 'GetServiceCapabilities': return { Action: {
        attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
        '$value': 'http://www.onvif.org/ver10/events/wsdl/EventPortType/GetServiceCapabilitiesResponse'
      }}
      case 'GetEventProperties': return { Action: {
        attributes: { xmlns: ONVIF.WSDL_ADDRESSING_URL },
        '$value': 'http://www.onvif.org/ver10/events/wsdl/EventPortType/GetEventPropertiesResponse'
      }}
    }

    return null
  }

  static CreatePullPointSubscription(args) {
    log.warn(`Got CreatePullPointSubscription for: ${JSON.stringify(args)}`)

    // Handle InitialTermimationTime argument to set pull point expiration date time
    let expire = null
    if (args && args.InitialTerminationTime) {
      const dt = DateTime.fromISO(args.InitialTerminationTime)
      if (dt.isValid) {
        expire = dt.toSeconds()
      } else {
        const duration = Duration.fromISO(args.InitialTerminationTime)
        if (duration.isValid) {
          expire = DateTime.local().plus(duration).toSeconds()
        }
      }
    }

    const point = OnvifPullPointManager.createNew(expire)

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
      'wsnt:TerminationTime': DateTime.fromSeconds(point.expire).toISO()
    }
  }

  static GetEventProperties() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS },
      TopicNamespaceLocation: 'http://strazh.rubezh.ru/wsdl',
      'wsnt:FixedTopicSet': true,
      'wstop:TopicSet': {
        attributes: { 'xmlns:wstop': ONVIF.WSBN_TOPIC_URL, 'xmlns:tmk': ONVIF.TRANSPORT_SECURITY_URL },
        'tmk:AccessControl': {
          attributes: { 'wstop:topic': true },
          'tmk:Accident': {
            attributes: { 'wstop:topic': true },
            'tt:MessageDescription': {
              'tt:Data': {
                attributes: { 'xmlns:xs': ONVIF.XML_SCHEMA_URL },
                '$xml': '<tt:SimpleItemDescription Name="Name" Type="xs:string"></tt:SimpleItemDescription>' +
                        '<tt:SimpleItemDescription Name="Name" Type="xs:string"></tt:SimpleItemDescription>'
              }
            }
          }, // Accident
          'tmk:Fault': {
            attributes: { 'wstop:topic': true },
            'tt:MessageDescription': {
              'tt:Data': {
                attributes: { 'xmlns:xs': ONVIF.XML_SCHEMA_URL },
                '$xml': '<tt:SimpleItemDescription Name="Name" Type="xs:string"></tt:SimpleItemDescription>' +
                        '<tt:SimpleItemDescription Name="Name" Type="xs:string"></tt:SimpleItemDescription>'
              }
            }
          } // Fault
        },
        'tns:notification': {
          attributes: { 'wstop:topic': true },
          'tns:ALERT': { attributes: { 'wstop:topic': true } },
          'tns:WARN': { attributes: { 'wstop:topic': true } },
          'tns:INFO': { attributes: { 'wstop:topic': true } }
        }
      },
      TopicExpressionDialect: {
        attributes: { xmlns: ONVIF.WSBN_URL },
        '$value': 'http://docs.oasis-open.org/wsn/t-1/TopicExpression/Concrete'
      },
      'wsnt:TopicExpressionDialect': 'http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet',
      MessageContentFilterDialect: 'http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter',
      MessageContentSchemaLocation: ONVIF.WSDL_ONVIF_SCHEMA,
    }
  }

  static GetServiceCapabilities() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS },
      Capabilities: {
        attributes: {
          WSSubscriptionPolicySupport: false,
          WSPullPointSupport: true,
          WSPausableSubscritionManagerInterfaceSupport: false,
          MaxNotificationProducers: 1,
          MaxPullPoints: 100,
          PersistentNotificationStorage: false
        },
      }
    }
  }
}

module.exports = OnvifEventHandler
