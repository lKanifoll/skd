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

const WSDL_DISCOVERY_PORT = 3702
const WSDL_DISCOVERY_ADDR = '239.255.255.250'
const WSDL_DISCOVERY_HELLO_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Hello'
const WSDL_DISCOVERY_PROBE_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe'
const WSDL_DISCOVERY_PROBE_TO_URN = 'schemas-xmlsoap-org:ws:2005:04:discovery'
const WSDL_DISCOVERY_PROBE_MATCH_URL = 'http://schemas.xmlsoap.org/ws/2005/04/discovery/ProbeMatches'
const WSDL_DISCOVERY_ANONYMOUS_URL = 'http://schemas.xmlsoap.org/ws/2004/08/addressing/role/anonymous'
const ONVIF_SCOPES = [
  'onvif://www.onvif.org/profile/Streaming',
  'onvif://www.onvif.org/name/STR20-IP',
  'onvif://www.onvif.org/hardware/STR20-IP'
]
const INSTANCE_ID = Date.now()
let MESSAGE_NUMBER = 0

const log = intel.getLogger('REST.ONVIF')

const SERVICE = {
  DeviceService: {
    Capabilities: {
      GetWsdlUrl: function(args) {
        log.warn(`GetWsdlUrl, args: ${JSON.stringify(args)}`)
        return { WsdlUrl: 'http://' + OnvifHandler.getIp() + '/wsdl' }
      }
    },
    System: {
      GetScopes: args => {
        log.warn(`GetScopes, args: ${JSON.stringify(args)}`)
          return { Scopes: ONVIF_SCOPES.map(scope => {
            return { 'ScopeDef': 'Fixed', 'ScopeItem': scope }
          }) }
      },
      GetCapabilities: args => {
        log.warn(`GetCapabilities, args: ${JSON.stringify(args)}`)
        return {
          Capabilities: {
            DeviceCapabilities: {
              XAddr: (config.https ? 'https' : 'http') + '://' + OnvifHandler.getIp() + '/onvif/device_service',
              System: {
                DiscoveryResolve: true,
                DiscoveryBye: false,
                RemoteDiscovery: true,
                SystemBackup: false,
                SystemLogging: false,
                FirmwareUpgrade: false,
                SupportedVersions: [ { Major: 1, Minor: 0 }]
              }
            }
          }
        }
      }
    } // System
  } // DeviceService
}

class OnvifHandler {
  constructor() {
    this.soap_ = null
    this.socket_ = null
  }

  start(app) {
    log.info('Starting onvif server')
    const dsc = fs.readFileSync(path.join(__dirname, '../config/onvif-server.wsdl'), 'utf-8')
    this.soap_ = soap.listen(app, '/onvif/device_service', SERVICE, dsc, err => {
      if (err) { log.error(`Error initializing soap server: ${err.message}`) }
    })

    this.soap_.log = (type, data) => { log.verbose(`${type}: ${data}`) }
    this.soap_.on('request', (request, methodName) => {
      log.warn(`Got request for ${methodName}`)
    })

    this.socket_ = dgram.createSocket('udp4')
    this.socket_.on('error', err => log.error(`WSDL discovery socket error: ${err.message}`))
    this.socket_.on('message', this.handleDiscoveryMessage.bind(this))
    this.socket_.bind(WSDL_DISCOVERY_PORT, () => {
      this.socket_.addMembership(WSDL_DISCOVERY_ADDR)
      this.sendHello()
    })
  }

  handleDiscoveryMessage(msg, rinfo) {
    // log.debug(`WSDL discovery message from ${rinfo.address}`)

    const xml = msg.toString()
    // log.verbose(`Message: ${xml}`)
    if (parser.validate(xml) !== true) {
      log.warn(`Bad WSDL discovery message: ${xml}, skipping...`)
      return
    }

    const data = parser.parse(xml, { ignoreNameSpace: true })
    log.verbose(`Got data: ${JSON.stringify(data, null, 2)}`)

    try {
      const header = data.Envelope.Header
      // Skip other than probe
      if (header.Action !== WSDL_DISCOVERY_PROBE_URL) { return }
      // Skip proxy request
      if (header.To !== 'urn:' + WSDL_DISCOVERY_PROBE_TO_URN) { return }

      const probe = data.Envelope.Body.Probe
      if (!probe || !probe.Types) { return }

      // Check types
      if (typeof probe.Types === Array) { if (!probe.Types.find(type => type.indexOf('Device') !== -1)) { return } }
      else { if (probe.Types.indexOf('Device') === -1) { return } }

      this.sendProbeMatch(header.ReplyTo.Address, header.MessageID, rinfo.address, rinfo.port)
    } catch (err) {
      log.error(`Error parsing WSDL discovery message: ${err.message}`)
    }
  }

  sendProbeMatch(to, messageId, host, port) {
    const writer = new XMLWriter()
    try {
      writer.startDocument()
        writer.startElement('s:Envelope')
        writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
        writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
        writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
          writer.startElement('s:Header')
            writer.writeElement('a:Action', WSDL_DISCOVERY_PROBE_MATCH_URL)
            writer.writeElement('a:MessageID', genUuid())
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
              writer.writeAttribute('xmlns:tds', 'http://www.onvif.org/ver10/device/wsdl/devicemgmt.wsdl')
                writer.startElement('a:EndpointReference')
                  writer.writeElement('a:Address', 'uuid:' + config.wsdl_endpoint_reference)
                writer.endElement()
                writer.writeElement('d:Types', 'tds:Device')
                ONVIF_SCOPES.forEach(scope => writer.writeElement('d:Scopes', scope))
                writer.writeElement('d:XAddrs', (config.https ? 'https' : 'http') + '://' + OnvifHandler.getIp() + '/onvif/device_service')
                writer.writeElement('d:MetadataVersion', '1')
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

  sendHello() {
    const writer = new XMLWriter()
    try {
      writer.startDocument()
        writer.startElement('s:Envelope')
        writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
        writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
        writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
          writer.startElement('s:Header')
            writer.writeElement('a:Action', WSDL_DISCOVERY_HELLO_URL)
            writer.writeElement('a:MessageID', genUuid())
            writer.writeElement('a:To', 'urn:schemas-xmlsoap-org:ws:2005:04:discovery')
            writer.startElement('d:AppSequence')
            writer.writeAttribute('InstanceId', INSTANCE_ID)
            writer.writeAttribute('MessageNumber', ++MESSAGE_NUMBER)
            writer.endElement()
          writer.endElement() // Header
          writer.startElement('s:Body')
            writer.startElement('d:Hello')
            writer.writeAttribute('xmlns:tds', 'http://www.onvif.org/ver10/device/wsdl/devicemgmt.wsdl')
              writer.startElement('a:EndpointReference')
                writer.writeElement('a:Address', 'uuid:' + config.wsdl_endpoint_reference)
              writer.endElement()
              writer.writeElement('d:Types', 'tds:Device')
              ONVIF_SCOPES.forEach(scope => writer.writeElement('d:Scopes', scope))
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
    if (this.socket_) {
      this.socket_.close()
    }
  }
}

const handler = new OnvifHandler()
module.exports = handler
