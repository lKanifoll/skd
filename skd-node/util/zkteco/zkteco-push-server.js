const router = require('express').Router()
const intel = require('intel')
const log = intel.getLogger('REST.ZKTECO.PUSH.SERVER')
const EventEmitter = require('events')
const StaffModel = require('../../nosql/staff')
const CardModel = require('../../nosql/card')
const ImageModel = require('../../nosql/image')
const StaffBioModel = require('../../nosql/staff-bio')
const BiometryModel = require('../../nosql/biometry')
const config = require('config')
const mqtt = require('mqtt')
const commandTransport = config.zkteco_transport_topic

class ZKTecoPushServer extends EventEmitter {

  static get addUserCommandTemplate() {
    return `C:295:DATA UPDATE user CardNo={cardno}\tPin={pin}\tPassword={password}\tGroup=1\tStartTime={starttime}\tEndTime={endtime}\tName={name}\tPrivilege=0`
  }

  static get deleteUserCommandTemplate() {
    return `C:337:DATA DELETE user Pin={pin}`
  }

  static get addBioPhotoCommandTemplate() {
    return `C:524:DATA UPDATE biophoto PIN={pin}\tType=0\tSize={size}\tContent={content}`
  }

  static get deleteBioPhotoCommandTemplate() {
    return `C:342:DATA DELETE biophoto PIN={pin}`
  }

  static get setUserTimeZoneCommandTemplate() {
    return `C:296:DATA UPDATE userauthorize Pin={pin}\tAuthorizeTimezoneId=1`
  }

  static get fetchAllUsersCommandTemplate() {
    return `C:415:DATA QUERY tablename=user,fielddesc=,filter=*`
  }

  constructor() {
    super()
    this.devices = {}
    this.commands = {}
    this.mqtt = mqtt.connect(config.mqtt_server)
    this.mqtt.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.mqtt.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      this.mqtt.subscribe(commandTransport, err => {
        if (err) {
          log.error(`Error subscribing to zkteco commands topic: ${err.message}`)
        }
      })
    })
    this.mqtt.on('message', (topic, message) => {
      try {
        switch (topic) {
          case commandTransport: {
            const data = JSON.parse(message)
            if (data.serial !== config.serial) {
              this.commandQueue(data.command, false)
            }
          }
        }
      } catch (err) {
        log.error(`Error handling message: ${message} from "${topic}": ${err.message}`)
      }
    })
  }

  async init() {
    // GET methods
    router.get('/cdata', this.cdataGET.bind(this))
    router.get('/ping', this.heartbeat.bind(this))
    router.get('/getrequest', this.getRequest.bind(this))
    /* TODO */
    router.get('/*', this.unreserchebleGET.bind(this))
    // POST methods
    router.post('/push', this.pushPOST.bind(this))
    router.post('/cdata', this.cdataPOST.bind(this))
    router.post('/registry', this.registry.bind(this))
    router.post('/devicecmd', this.devicecmd.bind(this))
    /* TODO */
    router.post('/querydata', this.querydata.bind(this))
    // PUT methods
    router.put('/commands', this.setCommands.bind(this))
    await this.initDevices()
    return router
  }

  /**
   * Initialization registered devices for this ztrazh controller
   * */
  async initDevices() {
    const bioDevicesIds = await BiometryModel.readAllIds()
    await (await BiometryModel.readList(bioDevicesIds))
      .filter((item) => item.data_.controller_serial === config.serial)
      .forEach((item) => {
        this.devices[item.data_['~SerialNumber']] = { ...item.data_ }
        this.commands[item.data_['~SerialNumber']] = []
      })
  }

  /**
   * Device entry point
   * */
  async cdataGET(req, res) {
    if (!this.devices[req.query['SN']]) {
      return res.send('OK')
    }
    res.send(`
        registry=ok
        RegistryCode=${this.devices[req.query['SN']].registryCode}
        ServerVersion=1.0
        ServerName=Strazh
        PushProtVer=3.1.2
        ErrorDelay=10
        RequestDelay=10
        Realtime=1
        SessionID=${this.devices[req.query['SN']].sessionId} 
    `)
  }

  /**
   * Device parameters
   * */
  async cdataPOST(req, res) {
    log.debug(`Device parameters ${req.body.toString("utf-8")}`)
    res.send('OK')
  }

  /**
   * Register device
   */
  async registry(req, res) {
    log.debug(`Register device ${req.url}`)
    const deviceInfo = {}
    // Serialize body data to object
    req.body.toString("utf8").split(",").forEach((item) => {
      const [key, value] = item.split("=")
      deviceInfo[key] = value
    })
    // Check device
    const bioDevicesIds = await BiometryModel.readAllIds()
    const [bioDevice] = (await BiometryModel.readList(bioDevicesIds))
      .filter((item) => item.data_.ip === deviceInfo['IPAddress'])
    // Bio device not attached to system
    if (!bioDevice) {
      res.statusCode = 403
      return res.end()
    }
    // Bio device has attached but not registered on this controller
    if (!bioDevice.data_['~SerialNumber']) {
      deviceInfo.controller_serial = config.serial
      bioDevice.update(Object.assign(bioDevice.data_, deviceInfo))
      this.clearAll = 1
    }
    // Registration & session keys
    const registryCode = ((Math.random() + 1).toString(36).substring(7) + (Math.random() + 1).toString(36).substring(7)).slice(0, 10)
    const sessionId = "30BFB04B2C8AECC72C01C03BFD549D15"
    this.devices[req.query['SN']] = Object.assign(bioDevice.data_, deviceInfo)
    this.devices[req.query['SN']].registryCode = registryCode
    this.devices[req.query['SN']].sessionId = sessionId
    // Commands queue
    this.commands[req.query['SN']] = []
    res.setHeader('Set-Cookie', `JSESSIONID=${sessionId}; Path=/; HttpOnly`)
    res.setHeader('Content-type', 'text/plain;charset=UTF-8')
    res.send(`RegistryCode=${registryCode}`)
  }

  /**
   * Download configuration parameters
   */
  async pushPOST(req, res) {
    log.debug("Download Configuration Parameters", req.url)
    if (!this.devices[req.query['SN']]) {
      return res.send('')
    }
    res.send(`
        registry=ok
        RegistryCode=${this.devices[req.query['SN']].registryCode}
        ServerVersion=1.0
        ServerName=Strazh
        PushProtVer=3.1.2
        ErrorDelay=10
        RequestDelay=10
        Realtime=1
        SessionID=${this.devices[req.query['SN']].sessionId} 
    `)
  }

  /**
   * Heartbeat
   */
  async heartbeat(req, res) {
    res.send("OK")
  }

  /**
   * Request commands queue
   */
  async getRequest(req, res) {
    log.debug(`Request commands queue ${req.url}`)
    if (!this.devices[req.query['SN']]) {
      res.statusCode = 401
      return res.end()
    }
    if (this.clearAll) {
      delete this.clearAll
      await this.addAllUsersOnDevices(false)
    }
    res.setHeader('Content-Type', 'text/plain;charset=utf-8')
    const result = this.commands[req.query['SN']].splice(0, 200).join('\n') || ""
    res.send(result)
  }

  /**
   * Returns for executed commands
   */
  async devicecmd(req, res) {
    if (!this.devices[req.query['SN']]) {
      res.statusCode = 401
      return res.end()
    }
    log.debug(`COMMAND RETURNED ${req.body.toString("utf8")}`)
    res.send("OK")
  }

  /**
   * Unsupported methods
   */
  async querydata(req, res) {
    log.debug(`UNSEARCHABLE POST ${req.url} ${req.body.toString("utf8")}`)
    const parsed = {
      name: "",
      data: []
    }

    // Parse response
    req.body.toString("utf8").split("\n").map((item, index) => {
      item && (parsed.data[index] = {})
      return item.replace("\r", "").split("\t").map((e) => {
        return e.split(" ").forEach((i) => {
          if (i.includes("=")) {
            const r = i.split("=")
            parsed.data[index][r[0]] = r[1]
          } else {
            parsed.name = i ? i : parsed.name
          }
        })
      })
    })
    this.emit("queryData", {
      query: req.query,
      payload: parsed
    })
    res.send("OK")
  }

  /**
   * Unsupported methods
   */
  async unreserchebleGET(req, res) {
    log.debug(`UNSEARCHABLE GET ${req.url}`)
    res.send("OK")
  }

  /**
   * @param user_uuid User uuid
   * @param card_code Associated card code
   * @param replica send command for other devices
   * @returns {Promise<void>}
   */
  async addUser(user_uuid, card_code, replica = true) {
    const user = await StaffModel.findById(user_uuid)
    const card = await CardModel.findById(card_code)
    if(card === null) {
      return Promise.resolve()
    }
    const image = await ImageModel.findById(user_uuid)
    // Prepare add user command template
    const addUserCmd = ZKTecoPushServer.addUserCommandTemplate
      .replace("{cardno}", card.code)
      .replace("{pin}", card.code)
      .replace("{password}", "")
      .replace("{starttime}", "0")
      .replace("{endtime}", "0")
      .replace("{name}", user.data_.surname || user.name)
    // Prepare add user bio photo command template
    const addBioPhotoCmd = ZKTecoPushServer.addBioPhotoCommandTemplate
      .replace("{pin}", card.code)
      .replace("{size}", image.image_data_raw.length)
      .replace("{content}", image.image_data_raw)
    // Prepare set user timezone command template
    const setUserTimeZoneCmd = ZKTecoPushServer.setUserTimeZoneCommandTemplate
      .replace("{pin}", card.code)
    this.commandQueue(addUserCmd, replica)
    this.commandQueue(addBioPhotoCmd, replica)
    this.commandQueue(setUserTimeZoneCmd, replica)
    log.debug(`Add user exec ${addUserCmd}`)
    const biouser = await StaffBioModel.findById(user.uuid)
    if (!biouser) {
      await new StaffBioModel({
        uuid: user.uuid,
        "ZKTeco 3.x": card.code
      }).create()
      await StaffBioModel.setCardCode(user.uuid, card.code)
    } else {
      if (biouser.json().card_code && biouser.json().card_code !== card_code) {
        return Promise.reject(Error('У вас уже есть привязанная биометрическая карта. Если вы хотите использовать другую, пожалуйста, отвяжите её'))
      }
      biouser.update(Object.assign(biouser.json(), {
        card_code,
        "ZKTeco 3.x": card_code
      }))
    }
    return Promise.resolve()
  }

  /**
   * Reload all users with biometry in device
   */
  async addAllUsersOnDevices(replica = true) {
    await this.dropAllUsersFromDevices(replica)
    const zCardsIds = await StaffBioModel.readAllIds()
    await Promise.all((await StaffBioModel.readList(zCardsIds))
      .filter((item) => item.data_['ZKTeco 3.x'])
      .map(async (item) => {
        await this.addUser(item.data_.uuid, item.data_.card_code, replica)
      }))
  }

  /**
   * @param {string} user_uuid user uuid
   * @param replica send command for other devices
   * @returns {Promise<void>}
   */
  async deleteUser(user_uuid, replica = true) {
    const staff_bio = await StaffBioModel.findById(user_uuid)
    const card = staff_bio.data_['ZKTeco 3.x']
    if (!card) {
      return
    }
    const deleteBioPhotoCmd = ZKTecoPushServer.deleteBioPhotoCommandTemplate
      .replace("{pin}", card)
    const deleteUserCmd = ZKTecoPushServer.deleteUserCommandTemplate
      .replace("{pin}", card)
    this.commandQueue(deleteBioPhotoCmd, replica)
    this.commandQueue(deleteUserCmd, replica)
    log.debug(`Delete user exec ${deleteUserCmd}`)
  }

  /**
   * Drop all users from devices
   */
  async dropAllUsersFromDevices(replica = true) {
    return new Promise((resolve, /*reject*/) => {
      if(!Object.keys(this.devices).length){
        return resolve(true)
      }
      const fetchCmd = ZKTecoPushServer.fetchAllUsersCommandTemplate
      this.on("queryData", (data) => {
        if (data.payload.name === "user") {
          data.payload.data.forEach((user) => {
            const deleteBioPhotoCmd = ZKTecoPushServer.deleteBioPhotoCommandTemplate
              .replace("{pin}", user.pin)
            const deleteUserCmd = ZKTecoPushServer.deleteUserCommandTemplate
              .replace("{pin}", user.pin)
            this.commandQueue(deleteBioPhotoCmd, replica)
            this.commandQueue(deleteUserCmd, replica)
            log.debug(`Delete all users exec ${deleteUserCmd}`)
          })
        }
        resolve(true)
      })
      this.commandQueue(fetchCmd, replica)
    })
  }

  /**
   * @param cmd ZKTeco formatted command
   * @param replica send command for other devices
   */
  commandQueue(cmd, replica = true) {
      for (const key in this.commands) {
        this.commands[key].push(cmd)
      }
    replica && this.mqtt.publish(commandTransport, JSON.stringify({
      command: cmd,
      serial: config.serial
    }), { qos: 2 })
  }

  async setCommands(req, res) {
    for (const key in this.commands) {
      this.commands[key].push(req.body)
    }
    res.send("OK")
  }
}


module.exports = new ZKTecoPushServer()