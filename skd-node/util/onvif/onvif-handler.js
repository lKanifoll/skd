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
const ONVIF = require(path.join(__dirname, './onvif-common'))
const OnvifDeviceHandler = require(path.join(__dirname, './onvif-device-handler'))
const OnvifEventHandler = require(path.join(__dirname, './onvif-event-handler'))
const OnvifPullPointSubscriptionHandler = require(path.join(__dirname, './onvif-pull-point-subscription-handler'))

const INSTANCE_ID = Math.round(Date.now()/1000)
let MESSAGE_NUMBER = 0

const log = intel.getLogger('REST.ONVIF')
const db = redis.createClient(config.redis_private)
db.on('error', err => log.critical(`Redis error: ${err}`))

class OnvifHandler {

  static saveConfig(config) {
    return new Promise((resolve, reject) => {
      const cfg = config || { DISCOVERY_MODE: ONVIF.DISCOVERY_MODE }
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

  static readConfig() {
    return new Promise((resolve, reject) => {
      db.get('onvif-config', (err, res) => {
        if (err) { return reject(new Error(`Error reading ONVIF config from db: ${err}`)) }
        else {
          resolve(res ? JSON.parse(res) : { DISCOVERY_MODE: 'Discoverable' })
        }
      })
    })
  }

  static generateXAddr(subpath) {
    return 'http://' + OnvifHandler.getIp() + `:${config.onvif_port}/onvif/device_service` + (subpath ? ('/' + subpath) : '')
  }

  constructor() {
    this.soap_ = null
    this.socket_ = null
  }

  getUser() {
    return new Promise((resolve, reject) => {
      db.hgetall('onvif-user', (err, res) => {
        if (err) { reject(new Error(`Error reading ONVIF user data from db: ${err}`)) }
        else { resolve(res ? res : { login: 'admin', password: 'abc12345' }) }
      })
    })
  }

  setUser(login, password) {
    return new Promise((resolve, reject) => {
      db.hmset('onvif-user', { login, password }, err => {
        if (err) { reject(new Error(`Error writing ONVIF user data to db: ${err}`)) }
        else { resolve() }
      })
    })
  }

  start(app) {
    log.info('Starting ONVIF server')

    const service = { DeviceService: { Device: {}, Event: {}, PullPointSubscription: {} } }

    OnvifDeviceHandler.register(OnvifHandler, service.DeviceService.Device)
    OnvifEventHandler.register(OnvifHandler, service.DeviceService.Event)
    OnvifPullPointSubscriptionHandler.register(OnvifHandler, service.DeviceService.PullPointSubscription)

    const dsc = fs.readFileSync(path.join(__dirname, '../../config/onvif-server.wsdl'), 'utf-8')
    this.soap_ = soap.listen(app, {
      path: '/onvif/device_service*',
      services: service,
      xml: dsc,
      enableChunkedEncoding: false,
      forceSoap12Headers: true,
      callback: err => {
        if (err) { log.error(`Error initializing soap server: ${err.message}`) }
        else { log.info('ONVIF server succussfully started') }
      }
    })

    db.get('onvif-config', (err, res) => {
      if (err) { log.error(`Error reading onvif configuration from db: ${err}`) }
      else if (res) { // Default config if there is no one saved
        const cfg = JSON.parse(res)
        ONVIF.DISCOVERY_MODE = cfg.DISCOVERY_MODE || 'Discoverable'
      }

      this.soap_.log = (type, data) => { log.verbose(`${type}: ${data}`) }
      this.soap_.on('request', (_request, methodName) => {
        log.verbose(`Got request for ${methodName}`)
      })
      this.soap_.addSoapHeader(methodName => {
        return this.addSoapHeader(methodName)
      })

      this.socket_ = dgram.createSocket('udp4')
      this.socket_.on('error', err => log.error(`WSDL discovery socket error: ${err.message}`))
      this.socket_.on('message', this.handleDiscoveryMessage.bind(this))
      this.socket_.bind(ONVIF.WSDL_DISCOVERY_PORT, () => {
        this.socket_.addMembership(ONVIF.WSDL_DISCOVERY_ADDR)
        OnvifHandler.sendHello()
      })
    })
  }

  addSoapHeader(methodName) {
    let header = null
    if ((header = OnvifDeviceHandler.addSoapHeader(methodName))) { return header }
    if ((header = OnvifEventHandler.addSoapHeader(methodName))) { return header }
    if ((header = OnvifPullPointSubscriptionHandler.addSoapHeader(methodName))) { return header }

    return null
  }

  handleDiscoveryMessage(msg, rinfo) {
    if (ONVIF.DISCOVERY_MODE === 'NonDiscoverable') { return }

    const xml = msg.toString()
    if (parser.validate(xml) !== true) {
      log.warn(`Bad WSDL discovery message: ${xml}, skipping...`)
      return
    }


    const data = parser.parse(xml, {
      ignoreNameSpace: true,
      ignoreAttributes: false,
      attrNodeName: 'attributes',
      attributeNamePrefix: ''
    })

    try {
      const header = data.Envelope.Header
      // Skip other than probe
      if (typeof header.Action !== 'object' && header.Action !== ONVIF.WSDL_DISCOVERY_PROBE_URL) { return }
      if (typeof header.Action === 'object' && header.Action['#text'] !== ONVIF.WSDL_DISCOVERY_PROBE_URL) { return }


      // Skip proxy request
      if (typeof header.To !== 'object' && header.To !== 'urn:' + ONVIF.WSDL_DISCOVERY_PROBE_TO_URN) { return }
      if (typeof header.To === 'object' && header.To['#text'] !== 'urn:' + ONVIF.WSDL_DISCOVERY_PROBE_TO_URN) { return }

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
          if (probe.Scopes.attributes.MatchBy && !ONVIF.MATCHING_RULES.find(rule => rule === probe.Scopes.attributes.MatchBy)) {
            this.sendProbeFault(replyTo, header.MessageID, rinfo.address, rinfo.port)
            return
          }
          scopes = probe.Scopes['#text'].split(' ')
        } else {
          scopes = probe.Scopes.split(' ')
        }

        for (let scope of scopes) {
          if (!ONVIF.ONVIF_SCOPES_FIXED.concat(ONVIF.ONVIF_SCOPES_CONFIGURABLE).concat(ONVIF.ONVIF_SCOPES_CONFIGURABLE).find(onvif => onvif.indexOf(scope) === 0)) { return }
        }
      }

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
            writer.writeElement('a:Action', ONVIF.WSDL_DISCOVERY_PROBE_MATCH_URL)
            writer.writeElement('a:MessageID', 'uuid:' + genUuid())
            writer.writeElement('a:RelatesTo', messageId || '')
            writer.writeElement('a:To', to || ONVIF.WSDL_DISCOVERY_ANONYMOUS_URL)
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
                  writer.writeElement('a:Address', `http://strazh.rubezh.ru/controller/${config.serial}`)
                writer.endElement()
                writer.writeElement('d:Types', 'tds:Device')
                writer.writeElement('d:Scopes', ONVIF.ONVIF_SCOPES_FIXED.concat(ONVIF.ONVIF_SCOPES_CONFIGURABLE).concat(ONVIF.ONVIF_SCOPES_CONFIGURABLE).join(' '))
                writer.writeElement('d:XAddrs', OnvifHandler.generateXAddr() + ' ' + OnvifHandler.generateXAddr('event'))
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
            writer.writeElement('a:Action', ONVIF.WSDL_DISCOVERY_HELLO_URL)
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
                writer.writeElement('a:Address', `http://strazh.rubezh.ru/controller/${config.serial}`)
              writer.endElement()
              writer.writeElement('d:Types', 'tds:Device')
              writer.writeElement('d:Scopes', ONVIF.ONVIF_SCOPES_FIXED.concat(ONVIF.ONVIF_SCOPES_CONFIGURABLE).join(' '))
              writer.writeElement('d:XAddrs', OnvifHandler.generateXAddr() + ' ' + OnvifHandler.generateXAddr('events'))
              writer.writeElement('d:MetadataVersion', '1')
            writer.endElement() // Hello
          writer.endElement() // Body
        writer.endElement() // Envelope
      writer.endDocument()

      const socket = dgram.createSocket('udp4')
      socket.send(writer.toString(), ONVIF.WSDL_DISCOVERY_PORT, ONVIF.WSDL_DISCOVERY_ADDR, err => {
        if (err) { log.error(`Error sending WSDL Hello message: ${err.message}`) }
        socket.close()
      })
    } catch(err) {
      log.error(`Error generating WSDL discovery Hello message: ${err.message}`)
      return
    }
  }

  sendBye() {
    if (ONVIF.DISCOVERY_MODE === 'NonDiscoverable') { return }

    const writer = new XMLWriter()
    writer.startDocument('1.0', 'utf-8')
      writer.startElement('s:Envelope')
      writer.writeAttribute('xmlns:a', 'http://schemas.xmlsoap.org/ws/2004/08/addressing')
      writer.writeAttribute('xmlns:d', 'http://schemas.xmlsoap.org/ws/2005/04/discovery')
      writer.writeAttribute('xmlns:s', 'http://www.w3.org/2003/05/soap-envelope')
        writer.startElement('s:Header')
          writer.writeElement('a:Action', ONVIF.WSDL_DISCOVERY_BUY_URL)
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
              writer.writeElement('a:Address', `http://strazh.rubezh.ru/controller/${config.serial}`)
            writer.endElement()
          writer.endElement() // Bye
        writer.endElement() // Body
      writer.endElement() // Envelope
    writer.endDocument()

    const socket = dgram.createSocket('udp4')
    socket.send(writer.toString(), ONVIF.WSDL_DISCOVERY_PORT, ONVIF.WSDL_DISCOVERY_ADDR, err => {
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
          writer.writeElement('a:Action', ONVIF.WSDL_DISCOVERY_FAULT_URL)
          writer.writeElement('a:MessageID', 'uuid:' + genUuid())
          writer.writeElement('a:RelatesTo', messageId || '')
          writer.writeElement('a:To', to || ONVIF.WSDL_DISCOVERY_ANONYMOUS_URL)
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
            writer.writeElement('d:SupportedMatchingRules', ONVIF.MATCHING_RULES.join(' '))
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
