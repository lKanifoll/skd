const path = require('path')
const fs = require('fs')
const soap = require('soap')
const intel = require('intel')
const dgram = require('dgram')
const parser = require('fast-xml-parser')
const XMLWriter = require('xml-writer')
const genUuid = require('uuid/v1')
const config = require('config')
const os = require('os')
const redis = require('redis')
const { DateTime } = require('luxon')

const WSDL_DISCOVERY_PORT = 3702
const WSDL_DISCOVERY_ADDR = '239.255.255.250'
const WSDL_DISCOVERY_HELLO_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Hello'
const WSDL_DISCOVERY_BUY_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Buy'
const WSDL_DISCOVERY_FAULT_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Fault'
const WSDL_DISCOVERY_PROBE_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe'
const WSDL_DISCOVERY_PROBE_TO_URN = 'schemas-xmlsoap-org:ws:2005:04:discovery'
const WSDL_DISCOVERY_PROBE_MATCH_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/ProbeMatches'
const WSDL_DISCOVERY_ANONYMOUS_URL = 'http://schemas.xmlsoap.org/ws/2004/08/addressing/role/anonymous'
const WSDL_ONVIF_DEVICE = 'http://www.onvif.org/ver10/device/wsdl'
const WSDL_ONVIF_SCHEMA = 'http://www.onvif.org/ver10/schema'
const ONVIF_SCOPES_FIXED = [
  'onvif://www.onvif.org/location/country/russia',
  'onvif://www.onvif.org/name/STRAZH',
  'onvif://www.onvif.org/hardware/STR20-IP'
]
const MATCHING_RULES = [
  'http://schemas.xmlsoap.org/ws/2005/04/discovery/rfc2396'
]
const INSTANCE_ID = Math.round(Date.now()/1000)

let MESSAGE_NUMBER = 0
let DISCOVERY_MODE = 'Discoverable'
let ONVIF_SCOPES_CONFIGURABLE = []

const log = intel.getLogger('REST.ONVIF')
const db = redis.createClient(config.redis_private)
db.on('error', err => log.critical(`Redis error: ${err}`))

const SERVICE = {
  DeviceService: {
    Device: {
      GetWsdlUrl: () => {
        return { attributes: { xmlns: WSDL_ONVIF_DEVICE }, WsdlUrl: 'http://' + OnvifHandler.getIp() + '/onvif/device_service' }
      },
      GetScopes: () => {
        return {
          attributes: { xmlns: WSDL_ONVIF_DEVICE },
          Scopes: ONVIF_SCOPES_FIXED.map(scope => {
            return { 'tt:ScopeDef': 'Fixed', 'tt:ScopeItem': scope }
          }).concat(ONVIF_SCOPES_CONFIGURABLE.map(scope => { return { 'tt:ScopeDef': 'Configurable', 'tt:ScopeItem': scope } } ))
        }
      },
      SetScopes: args => {
        log.warn(`SetScopes args: ${JSON.stringify(args)}`)
        if (args.Scopes) {
          if (Array.isArray(args.Scopes)) {
            ONVIF_SCOPES_CONFIGURABLE = args.Scopes
          } else { ONVIF_SCOPES_CONFIGURABLE = [args.Scopes] }
        }
        OnvifHandler.sendHello()
        return { attributes: { xmlns: WSDL_ONVIF_DEVICE } }
      },
      AddScopes: args => {
        log.warn(`AddScopes args: ${JSON.stringify(args)}`)
        if (args.ScopeItem) {
          if (Array.isArray(args.ScopeItem)) {
            ONVIF_SCOPES_CONFIGURABLE.push(...args.ScopeItem)
          } else { ONVIF_SCOPES_CONFIGURABLE.push(args.ScopeItem) }
        }
        OnvifHandler.sendHello()
        return { attributes: { xmlns: WSDL_ONVIF_DEVICE } }
      },
      RemoveScopes: args => {
        if (args.ScopeItem) {
          if (Array.isArray(args.ScopeItem)) {
            args.ScopeItem.forEach(item => ONVIF_SCOPES_CONFIGURABLE = ONVIF_SCOPES_CONFIGURABLE.filter(scope => scope !== item))
          } else {
            ONVIF_SCOPES_CONFIGURABLE = ONVIF_SCOPES_CONFIGURABLE.filter(scope => scope !== args.ScopeItem)
          }
        }

        OnvifHandler.sendHello()
        return { attributes: { xmlns: WSDL_ONVIF_DEVICE }, ScopeItem: args.ScopeItem || {} }
      },
      GetCapabilities: args => {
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
          attributes: { xmlns: WSDL_ONVIF_SCHEMA },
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
          attributes: { xmlns: WSDL_ONVIF_SCHEMA },
          XAddr: xaddr,
          WSSubscriptionPolicySupport: false,
          WSPullPointSupport: false,
          WSPausableSubscriptionManagerInterfaceSupport: false
        }

        return {
          attributes: { xmlns: WSDL_ONVIF_DEVICE },
          Capabilities: {
            Device: !category || category.All || category.Device ? device : undefined,
            Events: !category || category.All || category.Events ? events : undefined,
          }
        }
      }, // GetCapabilities
      GetSystemDateAndTime: () => {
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
      }, // GetSystemDateAndTime
      GetDeviceInformation: () => {
        log.warn(`GetDeviceInformation`)
        return {
          Manufacturer: 'Rubezh',
          Model: 'STRAZH STR20-IP',
          FirmwareVersion: '1.0.0',
          SerialNumber: config.serial,
          HardwareId: config.serial
        }
      },
      SystemReboot: () => {
        setTimeout(() => process.emit('CloseSkd'), 1000)
        return { attributes: { xmlns: WSDL_ONVIF_DEVICE }, Message: 'Rebooting now!' }
      },
      GetDiscoveryMode: () => { return { attributes: { xmlns: WSDL_ONVIF_DEVICE }, DiscoveryMode: DISCOVERY_MODE } },
      SetDiscoveryMode: (args) => {
        log.warn(`SetDiscoveryMode: ${JSON.stringify(args)}`)
        switch (args.DiscoveryMode) {
          case 'Discoverable': DISCOVERY_MODE = 'Discoverable'; break
          case 'NonDiscoverable': DISCOVERY_MODE = 'NonDiscoverable'; break
        }
        return OnvifHandler.saveConfig().then(() => { return { attributes: { xmlns: WSDL_ONVIF_DEVICE } } })
      }
    } // Device
  } // DeviceService
}

class OnvifHandler {

  static saveConfig() {
    return new Promise((resolve, reject) => {
      const cfg = { DISCOVERY_MODE }
      db.set('onvif-config', JSON.stringify(cfg), err => {
        if (err) {
          log.error(`Error saving onvif config to db: ${err}`)
          reject(new Error('Database error'))
          return
        }

        resolve()
      })
    })
  }

  constructor() {
    this.soap_ = null
    this.socket_ = null
  }

  start(app) {
    log.info('Starting onvif server')

    const dsc = fs.readFileSync(path.join(__dirname, '../config/onvif-server.wsdl'), 'utf-8')
    this.soap_ = soap.listen(app, {
      path: '/onvif/device_service',
      services: SERVICE,
      xml: dsc,
      enableChunkedEncoding: false,
      forceSoap12Headers: true
    }, err => {
      if (err) { log.error(`Error initializing soap server: ${err.message}`) }
    })

    db.get('onvif-config', (err, res) => {
      if (err) { log.error(`Error reading onvif configuration from db: ${err}`) }
      else if (res) { // Default config if there is no one saved
        const cfg = JSON.parse(res)
        DISCOVERY_MODE = cfg.DISCOVERY_MODE || 'Discoverable'
      }

      this.soap_.log = (type, data) => { log.verbose(`${type}: ${data}`) }
      this.soap_.on('request', (_request, methodName) => {
        log.warn(`Got request for ${methodName}`)
      })

      this.socket_ = dgram.createSocket('udp4')
      this.socket_.on('error', err => log.error(`WSDL discovery socket error: ${err.message}`))
      this.socket_.on('message', this.handleDiscoveryMessage.bind(this))
      this.socket_.bind(WSDL_DISCOVERY_PORT, () => {
        this.socket_.addMembership(WSDL_DISCOVERY_ADDR)
        OnvifHandler.sendHello()
      })
    })
  }

  handleDiscoveryMessage(msg, rinfo) {
    if (DISCOVERY_MODE === 'NonDiscoverable') { return }
    // log.debug(`WSDL discovery message from ${rinfo.address}`)

    const xml = msg.toString()
    // log.verbose(`Message: ${xml}`)
    if (parser.validate(xml) !== true) {
      log.warn(`Bad WSDL discovery message: ${xml}, skipping...`)
      return
    }

    const data = parser.parse(xml, { ignoreNameSpace: true, ignoreAttributes: false, attrNodeName: 'attributes', attributeNamePrefix: '' })
    // log.verbose(`Got data: ${JSON.stringify(data, null, 2)}`)

    try {
      const header = data.Envelope.Header
      // Skip other than probe
      if (header.Action !== WSDL_DISCOVERY_PROBE_URL) { return }
      // Skip proxy request
      if (header.To !== 'urn:' + WSDL_DISCOVERY_PROBE_TO_URN) { return }

      const probe = data.Envelope.Body.Probe
      const replyTo = header.ReplyTo ? header.ReplyTo.Address : ''
      if (!probe) { return }

      // Check types
      if (probe.Types) {
        if (typeof probe.Types === Array) { if (!probe.Types.find(type => type.indexOf('Device') !== -1)) { return } }
        else { if (probe.Types.indexOf('Device') === -1) { return } }
      }

      // Check scopes
      if (probe.Scopes) {
        let scopes = null
        if (probe.Scopes.attributes) {
          if (probe.Scopes.attributes.MatchBy && !MATCHING_RULES.find(rule => rule === probe.Scopes.attributes.MatchBy)) {
            this.sendProbeFault(replyTo, header.MessageID, rinfo.address, rinfo.port)
            return
          }
          scopes = probe.Scopes['#text'].split(' ')
        } else {
          scopes = probe.Scopes.split(' ')
        }

        for (let scope of scopes) {
          if (!ONVIF_SCOPES_FIXED.concat(ONVIF_SCOPES_CONFIGURABLE).concat(ONVIF_SCOPES_CONFIGURABLE).find(onvif => onvif.indexOf(scope) === 0)) { return }
        }
      }

      // log.verbose(`Got data: ${JSON.stringify(data, null, 2)}`)

      this.sendProbeMatch(replyTo, header.MessageID, rinfo.address, rinfo.port)
    } catch (err) {
      log.error(`Error parsing WSDL discovery message: ${err.message}`)
    }
  }

  sendProbeMatch(to, messageId, host, port) {
    const writer = new XMLWriter()
    try {
      writer.startDocument('1.0', 'utf-8')
        writer.startElement('s:Envelope')
        writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
        writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
        writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
          writer.startElement('s:Header')
            writer.writeElement('a:Action', WSDL_DISCOVERY_PROBE_MATCH_URL)
            writer.writeElement('a:MessageID', 'uuid:' + genUuid())
            writer.writeElement('a:RelatesTo', messageId || '')
            writer.writeElement('a:To', to || WSDL_DISCOVERY_ANONYMOUS_URL)
            writer.startElement('d:AppSequence')
            writer.writeAttribute('InstanceId', INSTANCE_ID)
            writer.writeAttribute('MessageNumber', ++MESSAGE_NUMBER)
            writer.endElement()
          writer.endElement() // Header
          writer.startElement('s:Body')
            writer.startElement('d:ProbeMatches')
              writer.startElement('d:ProbeMatch')
              writer.writeAttribute('xmlns:tds', 'http://www.onvif.org/ver10/device/wsdl')
                writer.startElement('a:EndpointReference')
                  writer.writeElement('a:Address', 'uuid:' + config.wsdl_endpoint_reference)
                writer.endElement()
                writer.writeElement('d:Types', 'tds:Device')
                writer.writeElement('d:Scopes', ONVIF_SCOPES_FIXED.concat(ONVIF_SCOPES_CONFIGURABLE).concat(ONVIF_SCOPES_CONFIGURABLE).join(' '))
                writer.writeElement('d:XAddrs', (config.https ? 'https' : 'http') + '://' + OnvifHandler.getIp() + '/onvif/device_service')
                writer.writeElement('d:MetadataVersion', '10')
              writer.endElement() // ProbeMatch
            writer.endElement() // ProbeMatches
          writer.endElement() // Body
        writer.endElement() // Envelope
      writer.endDocument()
    } catch(err) {
      log.error(`Error generating WSDL discovery Probe Match message: ${err.message}`)
      return
    }

    log.verbose(`Sending probe match reply to ${host}:${port}`)

    const socket = dgram.createSocket('udp4')
    socket.send(writer.toString(), port, host, err => {
      if (err) { log.error(`Error sending WSDL Hello message: ${err.message}`) }
      socket.close()
    })
  }

  static sendHello() {
    const writer = new XMLWriter()
    try {
      writer.startDocument('1.0', 'utf-8')
        writer.startElement('s:Envelope')
        writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
        writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
        writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
          writer.startElement('s:Header')
            writer.writeElement('a:Action', WSDL_DISCOVERY_HELLO_URL)
            writer.writeElement('a:MessageID', 'uuid:' + genUuid())
            writer.writeElement('a:To', 'urn:schemas-xmlsoap-org:ws:2005:04:discovery')
            writer.startElement('d:AppSequence')
            writer.writeAttribute('InstanceId', INSTANCE_ID)
            writer.writeAttribute('MessageNumber', ++MESSAGE_NUMBER)
            writer.endElement()
          writer.endElement() // Header
          writer.startElement('s:Body')
            writer.startElement('d:Hello')
            writer.writeAttribute('xmlns:tds', 'http://www.onvif.org/ver10/device/wsdl')
              writer.startElement('a:EndpointReference')
                writer.writeElement('a:Address', 'uuid:' + config.wsdl_endpoint_reference)
              writer.endElement()
              writer.writeElement('d:Types', 'tds:Device')
              writer.writeElement('d:Scopes', ONVIF_SCOPES_FIXED.concat(ONVIF_SCOPES_CONFIGURABLE).join(' '))
              writer.writeElement('d:XAddrs', (config.https ? 'https' : 'http') + '://' + OnvifHandler.getIp() + '/onvif/device_service')
              writer.writeElement('d:MetadataVersion', '1')
            writer.endElement() // Hello
          writer.endElement() // Body
        writer.endElement() // Envelope
      writer.endDocument()

      const socket = dgram.createSocket('udp4')
      socket.send(writer.toString(), WSDL_DISCOVERY_PORT, WSDL_DISCOVERY_ADDR, err => {
        if (err) { log.error(`Error sending WSDL Hello message: ${err.message}`) }
        socket.close()
      })
    } catch(err) {
      log.error(`Error generating WSDL discovery Hello message: ${err.message}`)
      return
    }
  }

  sendBye() {
    if (DISCOVERY_MODE === 'NonDiscoverable') { return }

    const writer = new XMLWriter()
    writer.startDocument('1.0', 'utf-8')
      writer.startElement('s:Envelope')
      writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
      writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
      writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
        writer.startElement('s:Header')
          writer.writeElement('a:Action', WSDL_DISCOVERY_BUY_URL)
          writer.writeElement('a:MessageID', 'uuid:' + genUuid())
          writer.writeElement('a:To', 'urn:schemas-xmlsoap-org:ws:2005:04:discovery')
          writer.startElement('d:AppSequence')
          writer.writeAttribute('InstanceId', INSTANCE_ID)
          writer.writeAttribute('MessageNumber', ++MESSAGE_NUMBER)
          writer.endElement()
        writer.endElement() // Header
        writer.startElement('s:Body')
          writer.startElement('d:Bye')
            writer.startElement('a:EndpointReference')
              writer.writeElement('a:Address', 'uuid:' + config.wsdl_endpoint_reference)
            writer.endElement()
          writer.endElement() // Bye
        writer.endElement() // Body
      writer.endElement() // Envelope
    writer.endDocument()

    const socket = dgram.createSocket('udp4')
    socket.send(writer.toString(), WSDL_DISCOVERY_PORT, WSDL_DISCOVERY_ADDR, err => {
      if (err) { log.error(`Error sending WSDL probe fault: ${err.message}`) }
      socket.close()
    })
  }

  sendProbeFault(to, messageId, host, port) {
    const writer = new XMLWriter()
    writer.startDocument('1.0', 'utf-8')
      writer.startElement('s:Envelope')
      writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
      writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
      writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
        writer.startElement('s:Header')
          writer.writeElement('a:Action', WSDL_DISCOVERY_FAULT_URL)
          writer.writeElement('a:MessageID', 'uuid:' + genUuid())
          writer.writeElement('a:RelatesTo', messageId || '')
          writer.writeElement('a:To', to || WSDL_DISCOVERY_ANONYMOUS_URL)
          writer.startElement('d:AppSequence')
          writer.writeAttribute('InstanceId', INSTANCE_ID)
          writer.writeAttribute('MessageNumber', ++MESSAGE_NUMBER)
          writer.endElement()
        writer.endElement() // Header
        writer.startElement('s:Body')
          writer.startElement('s:Fault')
            writer.startElement('s:Code')
              writer.writeElement('s:Value', 's:Sender')
              writer.startElement('s:Subcode').writeElement('s:Value', 'd:MatchingRuleNotSupported').endElement()
            writer.endElement() // Code
            writer.startElement('s:Reason').startElement('s:Text').writeAttribute('xml:lang', 'en').text('Specified matching rule is not supported.').endElement().endElement()
            writer.startElement('s:Detail')
            writer.writeElement('d:SupportedMatchingRules', MATCHING_RULES.join(' '))
            writer.endElement() // Detail
          writer.endElement() // Fault
        writer.endElement() // Body
      writer.endElement() // Envelope
    writer.endDocument()

    const socket = dgram.createSocket('udp4')
    const data = writer.toString()
    log.warn(`Sending probe match fault to ${host}:${port}: ${data}`)
    socket.send(data, port, host, err => {
      if (err) { log.error(`Error sending WSDL probe fault: ${err.message}`) }
      socket.close()
    })
  }

  /**
   * Get current IP address
   * @return {string} - current ip address or empty string
   */
  static getIp() {
    const list = os.networkInterfaces()

    const iface = Object.keys(list).find(name => name === config.network_iface_name)
    let eth0 = iface ? list[iface].find(data => data.family === 'IPv4' && data.address.indexOf('169.254.') !== 0) : null
    // Link local ?
    if (!eth0 && iface) {
      eth0 = list[iface].find(data => data.family === 'IPv4')
    }

    if (!eth0) {
      return 'localhost'
    }

    return eth0.address
  }

  stop() {
    this.sendBye()
    if (this.socket_) {
      this.socket_.close()
    }
  }
}

const handler = new OnvifHandler()
module.exports = handler
