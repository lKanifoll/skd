let DISCOVERY_MODE = 'Discoverable'
const ONVIF_SCOPES_CONFIGURABLE = []

class OnvifCommon {
  static get WSDL_DISCOVERY_PORT() { return 3702 }
  static get WSDL_DISCOVERY_ADDR() { return '239.255.255.250' }
  static get WSDL_DISCOVERY_HELLO_URL() { return 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Hello' }
  static get WSDL_DISCOVERY_BUY_URL() { return 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Buy' }
  static get WSDL_DISCOVERY_FAULT_URL() { return 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Fault' }
  static get WSDL_DISCOVERY_PROBE_URL() { return 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe' }
  static get WSDL_DISCOVERY_PROBE_TO_URN() { return 'schemas-xmlsoap-org:ws:2005:04:discovery' }
  static get WSDL_DISCOVERY_PROBE_MATCH_URL() { return 'http://schemas.xmlsoap.org/ws/2005/04/discovery/ProbeMatches' }
  static get WSDL_DISCOVERY_ANONYMOUS_URL() { return 'http://schemas.xmlsoap.org/ws/2004/08/addressing/role/anonymous' }
  static get WSDL_ADDRESSING_URL() { return 'http://www.w3.org/2005/08/addressing' }
  static get XML_SCHEMA_URL() { return 'http://www.w3.org/2001/XMLSchema' }
  static get TRANSPORT_SECURITY_URL() { return 'http://www.inforion.ru/schemas/sstmk/onvif/topics/sensors' }

  static get WSBN_URL() { return 'http://docs.oasis-open.org/wsn/b-2' }
  static get WSBN_TOPIC_URL() { return 'http://docs.oasis-open.org/wsn/t-1' }
  static get WSBN_TOPIC_DIALECT_CONCRETE_URL() { return 'http://docs.oasis-open.org/wsn/t-1/TopicExpression/Concrete' }

  static get WSBN_ONVIF_TOPIC_DIALECT_CONCRETE_SET_URL() { return 'http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet' }
  static get WSDL_ONVIF_DEVICE() { return 'http://www.onvif.org/ver10/device/wsdl' }
  static get WSDL_ONVIF_SCHEMA() { return 'http://www.onvif.org/ver10/schema' }
  static get WSDL_ONVIF_EVENTS() { return 'http://www.onvif.org/ver10/events/wsdl' }
  static get WSDL_ONVIF_TOPICS() { return 'http://www.onvif.org/onvif/ver10/topics/topicns.xml' }

  static get ONVIF_SCOPES_FIXED() { return [
    'onvif://www.onvif.org/location/country/russia',
    'onvif://www.onvif.org/name/STRAZH',
    'onvif://www.onvif.org/hardware/STR20-IP'
  ]}
  static get MATCHING_RULES() { return ['http://schemas.xmlsoap.org/ws/2005/04/discovery/rfc2396'] }
  static get ONVIF_SCOPES_CONFIGURABLE() { return ONVIF_SCOPES_CONFIGURABLE }
  static get DISCOVERY_MODE() { return DISCOVERY_MODE }
  static set DISCOVERY_MODE(mode) { DISCOVERY_MODE = mode }
  static get PULL_POINT_TIMEOUT_SEC() { return 10*60*1000 }
}

module.exports = OnvifCommon
