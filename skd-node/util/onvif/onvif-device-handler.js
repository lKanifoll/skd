const path = require('path')
const intel = require('intel')
const config = require('config')

const { DateTime, FixedOffsetZone } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))

const log = intel.getLogger('REST.ONVIF.DEVICE')
let OnvifHandler = null

const CAPABILITIES = {
  Network: { attributes: {
    IPFilter: false,
    ZeroConfiguration: false,
    IPVersion6: false,
    DynDNS: false,
    Dot11Configuration: false,
    Dot1XConfigurations: 0,
    HostnameFromDHCP: false,
    NTP: 0,
    DHCPv6: false
  }},
  Security: { attributes: {
    'TLS1.1': false,
    'TLS1.0': false,
    'TLS1.2': false,
    OnboardKeyGeneration: false,
    AccessPolicyConfig: false,
    DefaultAccessPolicy: true,
    Dot1X: false,
    RemoteUserHandling: false,
    'X.509Token': false,
    SAMLToken: false,
    KerberosToken: false,
    UsernameToken: false,
    HttpDigest: true,
    RELToken: false,
    MaxUsers: 100,
    MaxUserNameLength: '256',
    MaxPasswordLength: '256'
  }},
  System: { attributes: {
    DiscoveryResolve: true,
    DiscoveryBye: true,
    RemoteDiscovery: true,
    SystemBackup: false,
    SystemLogging: false,
    FirmwareUpgrade: false,
    HttpFirmwareUpgrade: false,
    HttpSystemBackup: false,
    HttpSystemLogging: false,
    HttpSupportInformation: false,
    StorageConfiguration: false,
    SupportedVersions: [{ Major: 1, Minor: 0 }]
  }}
}

class OnvifDeviceHandler {
  static register(IOnvifHandler, service) {
    OnvifHandler = IOnvifHandler
    const methods = [
      'GetWsdlUrl', 'GetScopes', 'SetScopes', 'AddScopes', 'RemoveScopes', 'GetCapabilities', 'GetSystemDateAndTime',
      'GetDeviceInformation', 'SystemReboot', 'GetDiscoveryMode', 'SetDiscoveryMode', 'GetServices', 'GetServiceCapabilities',
      'GetNetworkProtocols'
    ]
    methods.forEach(method => service[method] = OnvifDeviceHandler[method])
  }

  static addSoapHeader() {
    return null
  }

  static GetWsdlUrl() {
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE }, WsdlUrl: 'http://' + OnvifHandler.getIp() + '/onvif/device_service' }
  }

  static GetScopes() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      Scopes: ONVIF.ONVIF_SCOPES_FIXED.map(scope => {
        return { 'tt:ScopeDef': 'Fixed', 'tt:ScopeItem': scope }
      }).concat(ONVIF.ONVIF_SCOPES_CONFIGURABLE.map(scope => { return { 'tt:ScopeDef': 'Configurable', 'tt:ScopeItem': scope } } ))
    }
  }

  static SetScopes(args) {
    if (args.Scopes) {
      if (Array.isArray(args.Scopes)) {
        ONVIF.ONVIF_SCOPES_CONFIGURABLE = args.Scopes
      } else { ONVIF.ONVIF_SCOPES_CONFIGURABLE = [args.Scopes] }
    }
    OnvifHandler.sendHello()
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE } }
  }

  static AddScopes(args) {
    if (args.ScopeItem) {
      if (Array.isArray(args.ScopeItem)) {
        ONVIF.ONVIF_SCOPES_CONFIGURABLE.push(...args.ScopeItem)
      } else { ONVIF.ONVIF_SCOPES_CONFIGURABLE.push(args.ScopeItem) }
    }
    OnvifHandler.sendHello()
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE } }
  }

  static RemoveScopes(args) {
    if (args.ScopeItem) {
      if (Array.isArray(args.ScopeItem)) {
        args.ScopeItem.forEach(item => ONVIF.ONVIF_SCOPES_CONFIGURABLE = ONVIF.ONVIF_SCOPES_CONFIGURABLE.filter(scope => scope !== item))
      } else {
        ONVIF.ONVIF_SCOPES_CONFIGURABLE = ONVIF.ONVIF_SCOPES_CONFIGURABLE.filter(scope => scope !== args.ScopeItem)
      }
    }

    OnvifHandler.sendHello()
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE }, ScopeItem: args.ScopeItem || {} }
  }

  static GetCapabilities(args) {
    let category = null
    if (args) {
      if (Array.isArray(args.Category)) {
        category = {}
        args.Category.forEach(cat => category[cat] = cat)
      } else if (args.Category) {
        category = {}
        category[args.Category] = args.Category
      }
    }

    if (category && !category.All && !category.Device && !category.Events) {
      throw {
        Fault: {
          Code: { Value: 'soap:Receiver', Subcode: { Value: 'ter:ActionNotSupported', Subcode: { Value: 'ter:NoSuchService' } } },
          Reason: { Text: { attributes: { 'xml:lang': 'en' }, '$value': 'The requested WSDL service category is not supported by the device' } },
        }
      }
    }

    const device = {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
      XAddr: OnvifHandler.generateXAddr(),
      Network: {
        IPFilter: false,
        ZeroConfiguration: false,
        IPVersion6: false,
        DynDNS: false
      },
      System: {
        DiscoveryResolve: true,
        DiscoveryBye: true,
        RemoteDiscovery: true,
        SystemBackup: false,
        SystemLogging: false,
        FirmwareUpgrade: false,
        SupportedVersions: [{ Major: 1, Minor: 0 }]
      },
      IO: {
        InputConnectors: 2,
        RelayOutputs: 0
      },
      Security: {
        'TLS1.1': false,
        'TLS1.2': false,
        OnboardKeyGeneration: false,
        AccessPolicyConfig: false,
        'X.509Token': false,
        SAMLToken: false,
        KerberosToken: false,
        RELToken: false
      }
    }

    const events = {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
      XAddr: OnvifHandler.generateXAddr('event'),
      WSSubscriptionPolicySupport: false,
      WSPullPointSupport: true,
      WSPausableSubscriptionManagerInterfaceSupport: false
    }

    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      Capabilities: {
        Device: !category || category.All || category.Device ? device : undefined,
        Events: !category || category.All || category.Events ? events : undefined,
      }
    }
  } // GetCapabilities

  static GetSystemDateAndTime() {
    const udt = DateTime.utc()
    const ldt = DateTime.local().setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET))
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      'tds:SystemDateAndTime': {
        attributes: { xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
        DateTimeType: 'Manual',
        DaylightSavings: false,
        UTCDateTime: { Time: { Hour: udt.hour, Minute: udt.minute, Second: udt.second }, Date: { Year: udt.year, Month: udt.month, Day: udt.day } },
        LocalDateTime: { Time: { Hour: ldt.hour, Minute: ldt.minute, Second: ldt.second }, Date: { Year: ldt.year, Month: ldt.month, Day: ldt.day } },
      }
    }
  } // GetSystemDateAndTime

  static GetDeviceInformation() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      Manufacturer: 'Rubezh',
      Model: 'STRAZH STR20-IP',
      FirmwareVersion: '1.0.0',
      SerialNumber: config.serial,
      HardwareId: config.serial
    }
  }

  static SystemReboot() {
    setTimeout(() => process.emit('CloseSkd'), 1000)
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE }, Message: 'Rebooting now!' }
  }

  static GetDiscoveryMode() {
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE }, DiscoveryMode: ONVIF.DISCOVERY_MODE }
  }

  static SetDiscoveryMode(args) {
    log.info(`Setting discovery mode to ${args.DiscoveryMode}`)

    switch (args.DiscoveryMode) {
      case 'Discoverable': ONVIF.DISCOVERY_MODE = 'Discoverable'; break
      case 'NonDiscoverable': ONVIF.DISCOVERY_MODE = 'NonDiscoverable'; break
    }
    return OnvifHandler.saveConfig().then(() => { return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE } } })
  }

  static GetServiceCapabilities() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      Capabilities: CAPABILITIES
    }
  }

  static GetServices(args) {
    const includeCaps = args && (typeof args.IncludeCapability === 'boolean' ? args.IncludeCapability : args.IncludeCapability === 'true')

    const ret = {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      Service: [{
        Namespace: ONVIF.WSDL_ONVIF_DEVICE,
        XAddr: OnvifHandler.generateXAddr(),
        Capabilities: includeCaps ? { Capabilities: CAPABILITIES } : undefined,
        Version: { 'tt:Major': '1', 'tt:Minor': '0' }
      }, /* Device end */ {
        Namespace: ONVIF.WSDL_ONVIF_EVENTS,
        XAddr: OnvifHandler.generateXAddr('event'),
        Capabilities: includeCaps ? {
          Capabilities: {
            attributes: {
              xmlns: ONVIF.WSDL_ONVIF_EVENTS,
              WSSubscriptionPolicySupport: false,
              WSPullPointSupport: true,
              WSPausableSubscriptionManagerInterfaceSupport: false
            },
          }
        } : undefined,
        Version: { 'tt:Major': '1', 'tt:Minor': '0' }
      }], // Service
    }

    return ret
  }

  static GetNetworkProtocols() {
    return {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE },
      'tds:NetworkProtocols': {
        attributes: { xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
        Name: config.https ? 'HTTPS' : 'HTTP',
        Enabled: true,
        Port: [
          config.port,
          config.https ? 443 : 80
        ]
      }
    }
  }
}

module.exports = OnvifDeviceHandler
