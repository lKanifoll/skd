let DISCOVERY_MODE = 'Discoverable'
let ONVIF_SCOPES_CONFIGURABLE = []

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
  static get WSDL_ONVIF_DEVICE() { return 'http://www.onvif.org/ver10/device/wsdl' }
  static get WSDL_ONVIF_SCHEMA() { return 'http://www.onvif.org/ver10/schema' }
  static get WSDL_ONVIF_EVENTS() { return 'http://www.onvif.org/ver10/events/wsdl' }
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
