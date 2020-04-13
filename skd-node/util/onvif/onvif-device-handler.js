const path = require('path')
const intel = require('intel')
const config = require('config')

const { DateTime } = require('luxon')
const ONVIF = require(path.join(__dirname, './onvif-common'))

const log = intel.getLogger('REST.ONVIF.DEVICE')
let OnvifHandler = null

class OnvifDeviceHandler {
  static register(IOnvifHandler, service) {
    OnvifHandler = IOnvifHandler
    const methods = [
      'GetWsdlUrl', 'GetScopes', 'SetScopes', 'AddScopes', 'RemoveScopes', 'GetCapabilities', 'GetSystemDateAndTime',
      'GetDeviceInformation', 'SystemReboot', 'GetDiscoveryMode', 'SetDiscoveryMode'
    ]
    methods.forEach(method => service[method] = OnvifDeviceHandler[method])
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
    log.warn(`SetScopes args: ${JSON.stringify(args)}`)
    if (args.Scopes) {
      if (Array.isArray(args.Scopes)) {
        ONVIF.ONVIF_SCOPES_CONFIGURABLE = args.Scopes
      } else { ONVIF.ONVIF_SCOPES_CONFIGURABLE = [args.Scopes] }
    }
    OnvifHandler.sendHello()
    return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE } }
  }

  static AddScopes(args) {
    log.warn(`AddScopes args: ${JSON.stringify(args)}`)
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

    const xaddr = (config.https ? 'https' : 'http') + '://' + OnvifHandler.getIp() + '/onvif/device_service'
    const device = {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
      XAddr: xaddr,
      Network: {
        IPFilter: false,
        ZeroConfiguration: false,
        IPVersion6: false,
        DynDNS: false
      },
      System: {
        DiscoveryResolve: true,
        DiscoveryBye: false,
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
        'TLS1.1': true,
        'TLS1.2': true,
        OnboardKeyGeneration: true,
        AccessPolicyConfig: false,
        'X.509Token': false,
        SAMLToken: false,
        KerberosToken: false,
        RELToken: false
      }
    }

    const events = {
      attributes: { xmlns: ONVIF.WSDL_ONVIF_SCHEMA },
      XAddr: xaddr + '/events',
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
    log.warn(`GetSystemDateAndTime`)
    const udt = DateTime.utc()
    const ldt = DateTime.local()
    return {
      SystemDateAndTime: {
        DateTimeType: 'Manual',
        DaylightSavings: false,
        UTCDateTime: { Time: { Hour: udt.hour, Minute: udt.minute, Second: udt.second }, Date: { Year: udt.year, Month: udt.month, Day: udt.day } },
        LocalDateTime: { Time: { Hour: ldt.hour, Minute: ldt.minute, Second: ldt.second }, Date: { Year: ldt.year, Month: ldt.month, Day: ldt.day } },
      }
    }
  } // GetSystemDateAndTime

  static GetDeviceInformation() {
    log.warn(`GetDeviceInformation`)
    return {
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
    log.warn(`SetDiscoveryMode: ${JSON.stringify(args)}`)
    switch (args.DiscoveryMode) {
      case 'Discoverable': ONVIF.DISCOVERY_MODE = 'Discoverable'; break
      case 'NonDiscoverable': ONVIF.DISCOVERY_MODE = 'NonDiscoverable'; break
    }
    return OnvifHandler.saveConfig().then(() => { return { attributes: { xmlns: ONVIF.WSDL_ONVIF_DEVICE } } })
  }
}

module.exports = OnvifDeviceHandler
