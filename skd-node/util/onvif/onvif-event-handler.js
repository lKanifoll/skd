const path = require('path')
// const intel = require('intel')
const { DateTime, Duration } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifPullPointManager = require(path.join(__dirname, './onvif-pull-point-manager'))

// const log = intel.getLogger('REST.ONVIF.EVENT')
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
    // Handle InitialTermimationTime argument to set pull point expiration date time
    let expire = null
    let now = DateTime.utc()
    if (args && args.InitialTerminationTime) {
      const dt = DateTime.fromISO(args.InitialTerminationTime)
      if (dt.isValid) {
        expire = dt.toSeconds()
      } else {
        const duration = Duration.fromISO(args.InitialTerminationTime)
        if (duration.isValid) {
          expire = now.plus(duration).toSeconds()
        }
      }
    }

    const point = OnvifPullPointManager.createNew(expire)

    return {
      attributes: {
        'xmlns:wsnt': 'http://docs.oasis-open.org/wsn/b-2',
        'xmlns:wsa': ONVIF.WSDL_ADDRESSING_URL,
        xmlns: ONVIF.WSDL_ONVIF_EVENTS
      },
      SubscriptionReference: {
        'wsa:Address': OnvifHandler.generateXAddr('pull_point_subscription'),
        'wsa:ReferenceParameters': { 'PullPointId': point.id }
      },
      'wsnt:CurrentTime': now.toISO(),
      'wsnt:TerminationTime': DateTime.fromSeconds(point.expire).toUTC().toISO()
    }
  }

  static GetEventProperties() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_EVENTS },
      TopicNamespaceLocation: 'http://www.onvif.org/onvif/ver10/topics/topicns.xml',
      'wsnt:FixedTopicSet': true,
      'wstop:TopicSet': {
        attributes: {
          'xmlns:wstop': ONVIF.WSBN_TOPIC_URL,
          'xmlns:tmk': ONVIF.TRANSPORT_SECURITY_URL,
          'xmlns:tns1': ONVIF.WSDL_ONVIF_TOPICS
        },
        'tns1:Device': {
          'tmk:AccessControl': {
            attributes: { 'wstop:topic': true },
            'tmk:Accident': {
              attributes: { 'wstop:topic': true },
              'tt:MessageDescription': {
                attributes: { IsProperty: true },
                'tt:Data': {
                  attributes: { 'xmlns:xs': ONVIF.XML_SCHEMA_URL },
                  '$xml': '<tt:SimpleItemDescription Name="Name" Type="xs:string"></tt:SimpleItemDescription>' +
                          '<tt:SimpleItemDescription Name="Comment" Type="xs:string"></tt:SimpleItemDescription>' +
                          '<tt:SimpleItemDescription Name="Place" Type="xs:string"></tt:SimpleItemDescription>'
                }
              }
            }, // Accident
            'tmk:Fault': {
              attributes: { 'wstop:topic': true },
              'tt:MessageDescription': {
                attributes: { IsProperty: true },
                'tt:Data': {
                  attributes: { 'xmlns:xs': ONVIF.XML_SCHEMA_URL },
                  '$xml': '<tt:SimpleItemDescription Name="Name" Type="xs:string"></tt:SimpleItemDescription>' +
                          '<tt:SimpleItemDescription Name="Comment" Type="xs:string"></tt:SimpleItemDescription>' +
                          '<tt:SimpleItemDescription Name="Place" Type="xs:string"></tt:SimpleItemDescription>'
                }
              }
            } // Fault
          }, // AccessControl
        }, // Device
        // 'tns:notification': {
        //   attributes: { 'wstop:topic': true },
        //   'tns:ALERT': { attributes: { 'wstop:topic': true } },
        //   'tns:WARN': { attributes: { 'wstop:topic': true } },
        //   'tns:INFO': { attributes: { 'wstop:topic': true } }
        // }
      }, // TopicSet
      TopicExpressionDialect: [
        { attributes: { xmlns: ONVIF.WSBN_URL }, '$value': ONVIF.WSBN_TOPIC_DIALECT_CONCRETE_URL },
        { attributes: { xmlns: ONVIF.WSBN_URL }, '$value': ONVIF.WSBN_ONVIF_TOPIC_DIALECT_CONCRETE_SET_URL }
      ],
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
