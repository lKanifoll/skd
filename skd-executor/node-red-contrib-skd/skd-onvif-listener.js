const parser = require('fast-xml-parser')
const http = require('http')
const redis = require('redis')
const mqtt = require('mqtt')
const genUuid = require('uuid/v1')
const crypto = require('crypto')

const SUBSCRIPTION_TIME_IN_MINUTES = 60
const PULLING_TIMEOUT_IN_MILLISECONDS = 3000
const XML_PULLING_TIMEOUT_IN_SECONDS = PULLING_TIMEOUT_IN_MILLISECONDS / 1000
const MESSAGE_LIMIT = 1
const LAST_CAR_NUMBER_STORAGE_TIME_IN_MILLISECONDS = 10000
const RVI = 'RVI'

let lastCarNumbers = {}
let lastCarNumbersTimestamp = {}

/**
 *
 * @param {string} url
 * @param {string} data
 * @returns {Promise<string>}
 */
function request(url, data) {
  return new Promise((resolve, reject) => {
    let rawData = ''

    const req = http.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/soap+xml',
        'Content-Length': Buffer.byteLength(data) // is not optional param
      },
      timeout: 10000
    }, response => {
      response.on('data', chunk => {
        rawData += chunk
      })

      response.on('end', () => {
        if (response.statusCode === 200) {
          resolve(rawData)
        } else {
          reject(new Error(`Error request ${url} code: ${response.statusCode}`))
        }
      })
    })

    req.on('error', reject)
    req.on('timeout', () => reject(new Error('HTTP request timed out')))

    req.write(data)
    req.end()
  })
}

async function getPointByLPR(uuid, db) {
  const pointUUID = await new Promise((resolve, reject) => {
    db.get(`access_point_by_lpr:${uuid}`, (err, res) => {
      if (err) {
        return reject(new Error(`Error reading access point by LPR from db: ${err}`))
      }
      resolve(res)
    })
  })

  if (pointUUID) {
    return await new Promise((resolve, reject) => {
      db.hgetall(`access_point:${pointUUID}`, (err, res) => {
        if (err) {
          return reject(new Error(`Error reading access point params from db: ${err}`))
        }
        resolve(res)
      })
    })
  } else {
    return null
  }
}

async function getUserUuidByCarNumber(carNumber, db) {
  const userUUID = await new Promise((resolve, reject) => {
    db.lrange(`staff_by_car_number:${carNumber}`, 0, -1, (err, res) => {
      if (err) {
        return reject(new Error(`Error reading staff by car number from db: ${err}`))
      }
      resolve(res || [])
    })
  })

  return userUUID && userUUID.length ? userUUID[0] : ''
}

function getCarNumberFromItemByDeviceType(item, deviceType) {
  if (deviceType === RVI) {
    return item.attributes.Value
  } else {
    return item.PlateNumber
  }
}

function carNumberItemHandler(Item, deviceType) {
  const topic = deviceType === RVI ? 'text' : 'LicensePlateInfo'

  if (Array.isArray(Item)) {
    for (const item of Item) {
      if (item.attributes.Name === topic) {
        return getCarNumberFromItemByDeviceType(item, deviceType)
      }
    }
  } else if (Item.attributes.Name === topic) {
    return getCarNumberFromItemByDeviceType(Item, deviceType)
  } else {
    throw new Error(`Got ${deviceType} pull response do not contained expected value of car number`)
  }
}

function onvifEventUuid(item){
  if (Array.isArray(item)) {
    const [uuid] = item.filter((i) => i.attributes.Name === 'uuid').map((i) => i.attributes.Value)
    return uuid
  }
  return ''
}

function onvifEventSubtype(item){
  if (Array.isArray(item)) {
    const subtype = item.filter((i) => i.attributes.Name === 'subtype')
    if (subtype.length) {
      return subtype[0].attributes.Value
    } else return ''
  } else return ''
}

function getIdentificationMethod(device_uuid, access_point) {
  if (!access_point) {
    return 'lpr'
  }

  if (access_point.side_a_lpr === device_uuid) {
    return access_point.side_a_identification_method
  } else {
    return access_point.side_b_identification_method
  }
}

async function getAllDevicesByThisController(db, controller) {
  const devicesUUIDs = await new Promise((resolve, reject) => {
    db.lrange('lpr_all', 0, -1, (err, res) => {
      if (err) {
        return reject(new Error(`Error getting pin users list: ${err}`))
      }
      resolve(res || [])
    })
  })

  if (!devicesUUIDs.length) {
    return []
  }

  const promises = devicesUUIDs.map(deviceUUID => {
    return new Promise((resolve, reject) => {
      db.hgetall(`lpr:${deviceUUID}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading lpr ${deviceUUID} data: ${err}`))
          return
        }
        resolve(res)
      })
    })
  })

  const allLPRs = await Promise.all(promises)

  const barriersReadersWithControllerSerial = [
    'side_a_reader',
    'side_a_sensor',
    'side_a_remote_button',
    'up_lock',
    'side_b_sensor',
    'side_b_reader',
    'side_b_remote_button',
    'down_lock'
  ]
  const resLPRs = []
  for (const lpr of allLPRs) {
    const link_to_access_point_uuid = await new Promise((resolve, reject) => {
      db.get(`access_point_by_lpr:${lpr.uuid}`, (err, res) => {
        if (err) {
          return reject(new Error(`Error reading access point by LPR from db: ${err}`))
        } else {
          resolve(res ? res : undefined)
        }
      })
    })

    if (!link_to_access_point_uuid) {
      continue
    }

    const accessPoint = await new Promise((resolve, reject) => {
      db.hgetall(`access_point:${link_to_access_point_uuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access point ${link_to_access_point_uuid} data: ${err}`))
          return
        }
        resolve(res)
      })
    })
    if (!accessPoint) {
      continue
    }

    for (const device of barriersReadersWithControllerSerial) {
      const currentDevice = accessPoint[device]
      if (!currentDevice) {
        continue
      }

      const multi = db.multi()
      multi.select(1)

      let deviceControllerSerial
      const uuid = currentDevice.substr(0, currentDevice.indexOf(':'))
      multi.hget(`device:${uuid}`, 'controller', (err, res) => {
        if (!err && res) {
          deviceControllerSerial = res
        }
      })
      multi.select(0)
      await new Promise((resolve, reject) => {
        multi.exec(err => {
          if (err) {
            return reject(new Error(`Error getting device data from db: ${err}`))
          }
          resolve()
        })
      })

      if (deviceControllerSerial === controller) {
        resLPRs.push(lpr)
        break
      }
    }
  }

  return resLPRs
}

function checkApIsBarrier(pointId, db) {
  return new Promise((resolve, reject) => {
    db.hget(`access_point:${pointId}`, 'type', (err, res) => {
      if (err) {
        reject(`Error reading access point type: ${err}`)
      } else {
        resolve(res === 'barrier')
      }
    })
  })
}

class CarNumbersListener {

  static get MAX_ERRORS_BEFORE_RESUBSCRIBE() {
    return 10
  }

  constructor(device, db, node, log) {
    this.device_ = device
    this.db_ = db
    this.node_ = node
    this.log_ = log
    this.disconnect_ = false
    this.pullAddress_ = ''
    this.subErrors_ = 0
    this.checkingErrors_ = false
    this.pulling_ = false

    this.resubsribeTimer_ = null
    this.errorCheckerTimer_ = null
    this.renewTimer_ = null
    this.pullTimer_ = null
    this.prevUuid_ = ''
  }

  init() {
    this.disconnect_ = false
    this.errorCheckerTimer_ = setInterval(() => this.checkErrors(), 1000)
    this.subscribeAndPull()
  }

  passwordDigest() {
    const timestamp = (new Date((process.uptime() * 1000))).toISOString()
    const nonce = Buffer.allocUnsafe(16);
    nonce.writeUIntLE(Math.ceil(Math.random() * 0x100000000), 0, 4)
    nonce.writeUIntLE(Math.ceil(Math.random() * 0x100000000), 4, 4)
    nonce.writeUIntLE(Math.ceil(Math.random() * 0x100000000), 8, 4)
    nonce.writeUIntLE(Math.ceil(Math.random() * 0x100000000), 12, 4)
    const cryptoDigest = crypto.createHash('sha1')
    cryptoDigest.update(Buffer.concat([nonce, Buffer.from(timestamp, 'ascii'), Buffer.from(this.device_.password, 'ascii')]))
    const passdigest = cryptoDigest.digest('base64')

    return {
      nonce: nonce.toString('base64'),
      passdigest,
      timestamp
    }
  }

  getSecuritySection () {
    if (!(this.device_.login && this.device_.password)) {
      return ''
    }

    const { passdigest, nonce, timestamp } = this.passwordDigest()

    return '<Security s:mustUnderstand="1" xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">' +
      '<UsernameToken>' +
      '<Username>' + this.device_.login + '</Username>' +
      '<Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">' +
      passdigest + '</Password>' +
      '<Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">' +
      nonce + '</Nonce>' +
      '<Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">' +
      timestamp + '</Created>' +
      '</UsernameToken>' +
      '</Security>'
  }

  release() {
    this.disconnect_ = true
    clearInterval(this.errorCheckerTimer_)

    clearTimeout(this.resubsribeTimer_)
    clearInterval(this.renewTimer_)
    clearInterval(this.pullTimer_)

    return this.unsubscribeFromPullPointEvents()
  }

  async checkErrors() {
    if (this.disconnect_ || this.checkingErrors_) {
      return
    }

    this.checkingErrors_ = true
    if (this.subErrors_ > this.constructor.MAX_ERRORS_BEFORE_RESUBSCRIBE) {
      try {
        this.log_.warn(`Subscription errors maximum exceeded (${this.subErrors_}), resubscribing to ${this.device_.onvif_url}`)
        clearInterval(this.renewTimer_)
        clearInterval(this.pullTimer_)
        clearTimeout(this.resubsribeTimer_)
        this.renewTimer_ = null
        this.pullTimer_ = null
        this.resubsribeTimer_ = null

        await this.unsubscribeFromPullPointEvents()
      } catch (err) {
        this.log_.error(`Error handling max errors violation: ${err.message}`)
      } finally {
        this.checkingErrors_ = false
        this.subErrors_ = 0
        this.subscribeAndPull()
      }
    }

    this.checkingErrors_ = false
  }

  async subscribeAndPull() {
    if (this.disconnect_) {
      return
    }
    try {
      await this.subscribeToPullPointEvents()

      if (this.disconnect_) {
        return
      }

      clearInterval(this.pullTimer_)
      this.pullTimer_ = setInterval(() => this.getCarNumbers(), PULLING_TIMEOUT_IN_MILLISECONDS)
      // this.getCarNumbers()
    } catch (err) {
      this.log_.error(`Error subscribing to pull point of ${this.device_.name}: ${err.message} ${err.stack}`)
      this.resubsribeTimer_ = setTimeout(() => this.subscribeAndPull(), 3000)
    }
  }

  async subscribeToPullPointEvents() {
    this.log_.debug(`Subscribing to ${this.device_.name} events`)

    const additionalNamespaces = this.device_.type === RVI ?
      'xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2"'
      :
      'xmlns:tns1="http://www.onvif.org/ver10/topics"'

    const filter = this.device_.type === RVI ?
      '<wsnt:TopicExpression Dialect="http://docs.oasis-open.org/wsn/t-1/TopicExpression/Simple">tnsaxis:CameraApplicationPlatform/LPR</wsnt:TopicExpression>\
      <wsnt:MessageContent Dialect="http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter">boolean(//tt:SimpleItem[@Name="text"])</wsnt:MessageContent>'
      :
      '<wsnt:TopicExpression Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:RuleEngine/Recognition/LicensePlate</wsnt:TopicExpression>\
      <wsnt:MessageContent Dialect="http://www.onvif.org/ver10/tev/messageContentFilter/ItemFilter">boolean(//tt:ElementItem[@Name="LicensePlateInfo"])</wsnt:MessageContent>' // ONVIF TODO testing in ONVIF camera !!!

    const securitySection = this.getSecuritySection()

    const xmlToSubscribe = '\
      <?xml version="1.0" encoding="UTF-8"?>\
      <SOAP-ENV:Envelope\
        xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
        xmlns:wsa="http://www.w3.org/2005/08/addressing"' + additionalNamespaces + '\
        xmlns:tet="http://www.onvif.org/ver10/events/wsdl">\
        <SOAP-ENV:Header>\
          <wsa:Action>http://www.onvif.org/ver10/events/wsdl/EventPortType/CreatePullPointSubscriptionRequest</wsa:Action>\
          <wsa:MessageID>uuid:' + genUuid() + '</wsa:MessageID>\
          <wsa:To>' + this.device_.onvif_url + `</wsa:To>\
          ${securitySection}
        </SOAP-ENV:Header>\
        <SOAP-ENV:Body>\
          <tet:CreatePullPointSubscription>\
            <tet:Filter>` + filter + '</tet:Filter>\
            <tet:InitialTerminationTime>PT' + SUBSCRIPTION_TIME_IN_MINUTES + 1 + 'M</tet:InitialTerminationTime>\
          </tet:CreatePullPointSubscription>\
        </SOAP-ENV:Body>\
      </SOAP-ENV:Envelope>'

    const xml = await request(this.device_.onvif_url, xmlToSubscribe).catch(e => e)
    if (xml instanceof Error) {
      throw new Error(`Error request for URL ${this.device_.onvif_url}`)
    }
    if (parser.validate(xml) !== true) {
      throw new Error(`Bad ONVIF CreatePullPointSubscriptionRequest response message: ${xml}, skipping...`)
    }

    if (this.disconnect_) {
      return
    }

    this.log_.info(`Successfully created pull point subscribtion to ${this.device_.onvif_url}`)

    const data = parser.parse(xml, {
      ignoreNameSpace: true,
      ignoreAttributes: false,
      attrNodeName: 'attributes',
      attributeNamePrefix: ''
    })

    this.pullAddress_ = data.Envelope.Body.CreatePullPointSubscriptionResponse.SubscriptionReference.Address // for RVI and ONVIF is the same
    clearInterval(this.renewTimer_)
    this.renewTimer_ = setInterval(() => this.renewSubscriptionToPullPointEvents(), SUBSCRIPTION_TIME_IN_MINUTES * 60 * 1000)
    this.subErrors_ = 0
  }

  async renewSubscriptionToPullPointEvents() {
    if (!this.pullAddress_ || this.disconnect_) {
      return
    }

    const securitySection = this.getSecuritySection()

    const xmlToRenew = '\
      <?xml version="1.0" encoding="UTF-8"?>\
      <SOAP-ENV:Envelope\
        xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
        xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2"\
        xmlns:wsa="http://www.w3.org/2005/08/addressing">\
        <SOAP-ENV:Header>\
          <wsa:Action>http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/RenewRequest</wsa:Action>\
          <wsa:MessageID>uuid:' + genUuid() + '</wsa:MessageID>\
          <wsa:To>' + this.pullAddress_ + `</wsa:To>\
          ${securitySection}
        </SOAP-ENV:Header>\
        <SOAP-ENV:Body>\
          <wsnt:Renew>\
            <wsnt:TerminationTime>PT` + SUBSCRIPTION_TIME_IN_MINUTES + 1 + 'M</wsnt:TerminationTime>\
          </wsnt:Renew>\
        </SOAP-ENV:Body>\
      </SOAP-ENV:Envelope>'

    try {
      const xml = await request(this.pullAddress_, xmlToRenew)
      if (!parser.validate(xml)) {
        this.log_.warn(`Bad ONVIF Renew message: ${xml}, skipping...`)
        ++this.subErrors_
        return
      }
      this.log_.info(`Successfully renewed subscription to ${this.pullAddress_}`)
    } catch (err) {
      ++this.subErrors_
      this.log_.error(`Error in renewSubscriptionToPullPointEvents -> ${err}`)
    }
  }

  async getCarNumbers() {
    if (!this.pullAddress_ || this.disconnect_ || this.pulling_) {
      return
    }
    this.pulling_ = true

    const securitySection = this.getSecuritySection()

    const xmlToPull = '\
      <?xml version="1.0" encoding="UTF-8"?>\
      <SOAP-ENV:Envelope\
        xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
        xmlns:wsa="http://www.w3.org/2005/08/addressing"\
        xmlns:tet="http://www.onvif.org/ver10/events/wsdl">\
        <SOAP-ENV:Header>\
          <wsa:Action>http://www.onvif.org/ver10/events/wsdl/PullPointSubscription/PullMessagesRequest</wsa:Action>\
          <wsa:MessageID>uuid:' + genUuid() + '</wsa:MessageID>\
          <wsa:To>' + this.pullAddress_ + `</wsa:To>\
          ${securitySection}
        </SOAP-ENV:Header>\
        <SOAP-ENV:Body>\
        <tet:PullMessages>\
          <tet:Timeout>PT` + XML_PULLING_TIMEOUT_IN_SECONDS + 'S</tet:Timeout>\
          <tet:MessageLimit>' + MESSAGE_LIMIT + '</tet:MessageLimit>\
        </tet:PullMessages>\
        </SOAP-ENV:Body>\
      </SOAP-ENV:Envelope>'

    let xml
    try {
      xml = await request(this.pullAddress_, xmlToPull)
      if (parser.validate(xml) !== true) {
        throw new Error(`Bad ONVIF PullMessagesRequest message: ${xml}, skipping...`)
      }
    } catch (err) {
      ++this.subErrors_
      this.log_.error(`PullMessagesRequest error: ${err.message}`)
      this.pulling_ = false
      return
    }

    try {
      const data = parser.parse(xml, {
        ignoreNameSpace: true,
        ignoreAttributes: false,
        attrNodeName: 'attributes',
        attributeNamePrefix: ''
      })

      if (data.Envelope.Body.Fault) {
        throw new Error(`Got pull point message with fault response: ${data.Envelope.Body.Fault}`)
      }

      let carNumber
      let currentStamp = 0
      let uuid = ''
      let eventSubtype = ''
      const PullMessagesResponse = data.Envelope.Body.PullMessagesResponse
      const currentTime = new Date(PullMessagesResponse.CurrentTime)
      const terminationTime = new Date(PullMessagesResponse.TerminationTime)

      if (currentTime && terminationTime && (terminationTime - currentTime > 0)) {
        clearTimeout(this.renewTimer_)
        this.renewTimer_ = setTimeout(() => this.renewSubscriptionToPullPointEvents(this.log_, this.pullAddress_), terminationTime - currentTime)
      }
      if ('NotificationMessage' in PullMessagesResponse) {
        const notificationMessage = PullMessagesResponse.NotificationMessage
        if (Array.isArray(notificationMessage)) {
          for (let i = 0; i < notificationMessage.length; i++) {
            const notificationTime = new Date(notificationMessage[i].Message.Message.attributes.UtcTime)
            if (currentStamp < notificationTime) {
              currentStamp = notificationTime
              const Item = this.device_.type === RVI ? notificationMessage[i].Message.Message.Data.SimpleItem : notificationMessage[i].Message.Message.Data.ElementItem
              carNumber = carNumberItemHandler(Item, this.device_.type)
              uuid = onvifEventUuid(Item)
              eventSubtype = onvifEventSubtype(Item)
            }
          }
        } else {
          const Item = this.device_.type === RVI ? notificationMessage.Message.Message.Data.SimpleItem : notificationMessage.Message.Message.Data.ElementItem
          carNumber = carNumberItemHandler(Item, this.device_.type)
          uuid = onvifEventUuid(Item)
          eventSubtype = onvifEventSubtype(Item)
        }

        if (eventSubtype === 'completed') {
            this.pulling_ = false
            return
        }

        if(uuid.length && uuid === this.prevUuid_) {
          this.pulling_ = false
          return
        } else {
          this.prevUuid_ = uuid
        }

        const onvif_url = this.device_.onvif_url

        if (
          lastCarNumbers[onvif_url] &&
          lastCarNumbers[onvif_url] === carNumber &&
          (new Date() - lastCarNumbersTimestamp[onvif_url]) < LAST_CAR_NUMBER_STORAGE_TIME_IN_MILLISECONDS
        ) {
          this.pulling_ = false
          return
        }

        lastCarNumbers[onvif_url] = carNumber
        lastCarNumbersTimestamp[onvif_url] = new Date()
        const access_point = await getPointByLPR(this.device_.uuid, this.db_)

        const event = {
          type: 'CAR NUMBER READ',
          identification_method: getIdentificationMethod(this.device_.uuid, access_point),
          device_uuid: this.device_.uuid,
          car_number: carNumber,
          access_point_uuid: access_point.uuid,
          user_uuid: await getUserUuidByCarNumber(carNumber, this.db_)
        }
        const msg = { payload: event }
        this.log_.debug(`Got new card number from ${this.pullAddress_}: ${carNumber}`)
        this.node_.send(msg)
      } else {
        this.log_.verbose('pull message response is empty')
      }

      this.subErrors_ = 0
    } catch (err) {
      ++this.subErrors_
      this.log_.error(`Error in getCarNumbers -> try -> catch -> ${err}`)
      this.pulling_ = false
    }

    this.pulling_ = false
  }

  async unsubscribeFromPullPointEvents() {
    if (!this.pullAddress_) {
      return
    }

    const xmlToUnsubscribe = '\
      <?xml version="1.0" encoding="UTF-8"?>\
      <SOAP-ENV:Envelope\
        xmlns:SOAP-ENV="http://www.w3.org/2003/05/soap-envelope"\
        xmlns:wsa="http://www.w3.org/2005/08/addressing"\
        xmlns:wsnt="http://docs.oasis-open.org/wsn/b-2">\
        <SOAP-ENV:Header>\
          <wsa:Action>http://docs.oasis-open.org/wsn/bw-2/SubscriptionManager/UnsubscribeRequest</wsa:Action>\
          <wsa:MessageID>uuid:' + genUuid() + '</wsa:MessageID>\
          <wsa:To>' + this.pullAddress_ + '</wsa:To>\
        </SOAP-ENV:Header>\
        <SOAP-ENV:Body>\
          <wsnt:Unsubscribe/>\
        </SOAP-ENV:Body>\
      </SOAP-ENV:Envelope>'

    try {
      const xml = await request(this.pullAddress_, xmlToUnsubscribe)
      if (parser.validate(xml) !== true) {
        this.log_.warn(`Bad ONVIF unsubscribe message: ${xml}, skipping...`)
        return
      }
      this.log_.info(`Successfully unsubscribed from ${this.pullAddress_}`)
    } catch (err) {
      this.log_.error(`Error unsubscribing from pull point ${this.pullAddress_}: ${err.message}`)
    } finally {
      this.pullAddress_ = ''
    }
  }
}

class ListenersManager {
  constructor() {
    this.listeners_ = []
    this.stop_ = false
  }

  startListeners(node, db, serial, log, getLogger) {
    getAllDevicesByThisController(db, serial)
      .then(devices => {

        if (this.stop_) {
          return
        }

        log.info(`Connecting to ${devices.length} LPRs`)

        this.listeners_ = devices.map(device => {
          try {
            const url = new URL(device.onvif_url)
            const listener = new CarNumbersListener(device, db, node, getLogger(`EXECUTOR.ONVIF_LISTENER.${url.host}`))
            listener.init()
            return listener
          } catch (err) {
            log.error(`Bad URL in LPR: ${device.onvif_url}, error: ${err.message}`)
          }
        }).filter(item => !!item)
      })
  }

  stopListeners() {
    this.stop_ = true
    return Promise.all(this.listeners_.map(listener => listener.release()))
  }
}

function onvifListener(RED) {
  function startListener(nodeConfig) {
    RED.nodes.createNode(this, nodeConfig)

    const node = this

    /** @type {ExecutorConfig} */
    const config = node.context().global.skdConfig
    const log = node.context().global.getLogger('EXECUTOR.ONVIF_LISTENER')
    const mainDb = redis.createClient(config.redis_main)
    const eventsTopic = '/' + config.serial + config.audit_events_topic
    const hardwareTopic = '/' + config.serial + config.hardware_events_topic

    mainDb.on('error', err => {
      log.error(`Redis main db error: ${err}`)
    })

    const client = mqtt.connect(config.mqtt_server)
    node.status({ fill: 'yellow', shape: 'ring', text: 'disconnected' })

    // Setup listeners
    let manager = new ListenersManager()
    manager.startListeners(node, mainDb, config.serial, log, node.context().global.getLogger)

    client.on('error', err => {
      log.error(`Error connecting to mqtt client: ${err}`)
    })

    client.on('connect', () => {
      log.info(`Successfully connected to MQTT`)

      client.subscribe([eventsTopic, hardwareTopic], { qos: 2 }, err => {
        if (err) {
          log.error(`Error subscribing to events/audit: ${err}`)
          return
        }
        node.status({ fill: 'green', shape: 'dot', text: 'connected' })
      })
    })

    client.on('message', async (_topic, message) => {
      try {
        const event = JSON.parse(message.toString())

        if (event.object_type === 'lpr') {
          switch (event.reason) {
            case 'CREATE':
            case 'MODIFY_DATA':
            case 'DELETE':
              log.info(`LPR ${event.reason} event`)
              manager.stopListeners()
              manager = new ListenersManager()
              manager.startListeners(node, mainDb, config.serial, log, node.context().global.getLogger)
              break
          }
        }

        if (event.object_type === 'access_points') {
          checkApIsBarrier(event.object_id, mainDb)
            .then(barrier => {
              if (barrier) {
                manager.stopListeners()
                manager = new ListenersManager()
                manager.startListeners(node, mainDb, config.serial, log, node.context().global.getLogger)
              }
            })
            .catch(err => log.error(`Error checking access point event is for barrier: ${err.message}`))
        }
        if (_topic === hardwareTopic && event.type === 'CAR NUMBER READ') {
          const eventData = {
            type: 'CAR NUMBER READ',
            car_number: event.data,
            identification_method: event.identification_method || 'lpr',
            device_addr: event.device_addr,
            subdev_addr: event.subdev_addr,
            subdev_type: event.subdev_type,
            user_uuid: await getUserUuidByCarNumber(event.data, mainDb)
          }
          const msg = { payload: eventData }
          log.debug(`Got new card number from hardware ${event.data}`)
          node.send(msg)
        }
      } catch (err) {
        log.error(`Error parsing event (${message}): ${err.message}`)
      }
    })

    // Cleanup on close
    node.on('close', done => {
      mainDb.quit()
      client.end()
      manager.stopListeners().then(done)
    })
  }

  RED.nodes.registerType('skd-onvif-listener', startListener)
}

module.exports = onvifListener
