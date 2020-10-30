const path = require('path')
const { DateTime, Duration } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifPullPointManager = require(path.join(__dirname, './onvif-pull-point-manager'))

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
    const now = DateTime.utc()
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

    // Handle topic filter
    let filter = null
    if (args && args.Filter && args.Filter.TopicExpression) {
      try {
        const ts = args.Filter.TopicExpression
        filter = {
          dialect: ts.attributes.Dialect,
          expression: ts['$value']
        }
      } catch(_err) {
        filter = null
      }
    }

    const point = OnvifPullPointManager.createNew(expire, filter)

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
      TopicNamespaceLocation: [
        ONVIF.TRANSPORT_SECURITY_URL,
        ONVIF.WSDL_ONVIF_TOPICS
      ],
      'wsnt:FixedTopicSet': true,
      'wstop:TopicSet': {
        attributes: {
          'xmlns:wstop': ONVIF.WSBN_TOPIC_URL,
          'xmlns:tmk': ONVIF.TRANSPORT_SECURITY_URL,
          'xmlns:tns1': ONVIF.WSDL_ONVIF_TOPICS,
          'xmlns:tt': ONVIF.WSDL_ONVIF_SCHEMA
        },
        'tns1:Device': {
          attributes: { 'wstop:topic': true },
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
          MaxNotificationProducers: 0,
          MaxPullPoints: 20,
          PersistentNotificationStorage: false
        },
      }
    }
  }
}

module.exports = OnvifEventHandler
