const EventEmitter = require("events")
const config = require("config")
const BiometryModel = require('../../nosql/biometry')
const intel = require('intel')
const log = intel.getLogger('BIOMETRY.HIKVISION.ISAPI.CLIENT')
const request = require("request")
const StaffModel = require("../../nosql/staff")
const ImageModel = require('../../nosql/image')
const StaffBioModel = require("../../nosql/staff-bio")
const crypto = require("crypto")
const CardModel = require("../../nosql/card")
const sseEmitter = require('../../util/sse-emitter')
const mqtt = require("mqtt")
const {v1: genUuid} = require('uuid')
const suppressUuid = (uuid) => uuid.replace(/-/g, '')
const commandTransport = config.hikvision_transport_topic

function hikError(err) {
  try {
    const error = JSON.parse(err.message)
    switch (error.subStatusCode) {
      case 'pupilDistanceTooSmall':
        return Error('Невозможно использовать это фото для биометрии. Попробуйте другую фотографию. Используйте качественное фото анфас, где хорошо видно лицо')
      case 'picFormatError':
        return Error('Некорректное фото. Используйте фото человека анфас, где хорошо видно лицо')
      default:
        return err
    }
  } catch (e) {
    return err
  }
}

class HikVisionISAPI extends EventEmitter {

  static get #addUserMethod() {
    return "POST"
  }

  static get #addUserCardMethod() {
    return "POST"
  }

  static get #deleteUserMethod() {
    return "PUT"
  }

  static get #addBioPhotoMethod() {
    return "POST"
  }

  static get #searchUserMethod() {
    return "POST"
  }

  static get #addUserURL() {
    return "/ISAPI/AccessControl/UserInfo/Record?format=json"
  }

  static get #addUserCardURL() {
    return "/ISAPI/AccessControl/CardInfo/Record?format=json"
  }

  static get #deleteUserURL() {
    return "/ISAPI/AccessControl/UserInfoDetail/Delete?format=json"
  }

  static get #addBioPhotoURL() {
    return "/ISAPI/Intelligent/FDLib/FaceDataRecord?format=json"
  }

  static get #searchUserURL() {
    return "/ISAPI/AccessControl/UserInfo/Search?format=json"
  }

  static get #addUserCommandTemplate() {
    return {
      "UserInfo": {
        "employeeNo": "{user_uuid}",
        "deleteUser": false,
        "name": "{name}",
        "userType": "normal",
        "Valid": {
          "enable": true,
          "beginTime": "2000-01-01T00:00:00",
          "endTime": "2037-12-31T23:59:59",
          "timeType": "local"
        },
        "doorRight": "1",
        "RightPlan": [
          {
            "doorNo": 1,
            "planTemplateNo": "1"
          }
        ]
      }
    }
  }

  static get #addUserCardCommandTemplate() {
    return {
      "CardInfo": {
        "employeeNo": "{user_uuid}",
        "cardNo": "{card_code}",
        "cardType": "normalCard"
      }
    }
  }

  static get #deleteUserCommandTemplate() {
    return {
      "UserInfoDetail": {
        "mode": "byEmployeeNo",
        "EmployeeNoList": [{
          "employeeNo": "{user_uuid}"
        }]
      }
    }
  }

  static get #addBioPhotoCommandTemplate() {
    return {
      "faceLibType": "blackFD",
      "FDID": "1",
      "FPID": "{user_uuid}",
      "saveFacePic": true
    }
  }

  static get #searchUserCommandTemplate() {
    return {
      "UserInfoSearchCond": {
        "searchID": `${new Date().getTime()}`,
        "searchResultPosition": 0,
        "maxResults": 100000,
        "fuzzySearch": "{user_uuid}"
      }
    }
  }

  #data_ = {}

  constructor() {
    super()
    this.#readSelfDevices().catch(e => log.error(`Read self devices: ${e.message}`))
    this.#clusterEventsListener()
    this.#data_.commandUuids = {}
  }

  get bioControllers() {
    return this.#data_.bioControllers
  }

  set #bioControllers(bioControllers) {
    this.#data_.bioControllers = bioControllers
  }

  get selfDevices() {
    return this.#data_.selfDevices
  }

  set #selfDevices(devices) {
    this.#data_.selfDevices = devices
  }

  #clusterEventsListener() {
    this.mqtt = mqtt.connect(config.mqtt_server)
    this.mqtt.on('error', err => log.error(`MQTT error: ${err.message}`))
    this.mqtt.on('connect', () => {
      log.info(`Successfully connected to MQTT server "${config.mqtt_server}"`)
      this.mqtt.subscribe(commandTransport, err => {
        if (err) {
          log.error(`Error subscribing to hikvision commands topic: ${err.message}`)
        }
      })
    })
    this.mqtt.on('message', (topic, message) => {
      try {
        switch (topic) {
          case commandTransport: {
            const data = JSON.parse(message)
            if (data.serial !== config.serial) {
              data.type === 'command' ? this.#clusterCommandsHandler(data) : this.#clusterResponseHandler(data)
            }
          }
        }
      } catch (err) {
        log.error(`Error handling message: ${message} from "${topic}": ${err.message}`)
      }
    })
  }

  async #clusterCommandsHandler(data) {
    switch (data.call) {
      case 'addUserOnHikDevices':
        try {
          await this.addUserOnHikDevices(data.user_uuid, data.card_code, false)
          this.#clusterResponseSender(data.command_uuid)
        } catch (err) {
          this.#clusterErrorSender(data.command_uuid, err)
        }
        break
      case 'updateUserOnHikDevices':
        try {
          await this.updateUserOnHikDevices(data.user_uuid, data.card_code, false)
          this.#clusterResponseSender(data.command_uuid)
        } catch (err) {
          this.#clusterErrorSender(data.command_uuid, err)
        }
        break
      case 'addAllUsersOnHikDevices':
        try {
          await this.addAllUsersOnHikDevices(false)
          this.#clusterResponseSender(data.command_uuid)
        } catch (err) {
          this.#clusterErrorSender(data.command_uuid, err)
        }
        break
      case 'cleanUserDataFromDevices':
        try {
          await this.cleanUserDataFromDevices(false)
          this.#clusterResponseSender(data.command_uuid)
        } catch (err) {
          this.#clusterErrorSender(data.command_uuid, err)
        }
        break
      case 'deleteUserFromHikDevices':
        try {
          await this.deleteUserFromHikDevices(data.user_uuid, false)
          this.#clusterResponseSender(data.command_uuid)
        } catch (err) {
          this.#clusterErrorSender(data.command_uuid, err)
        }
        break
    }
  }

  #clusterResponseHandler(data) {
    this.emit(`command_${data.command_uuid}`, data)
  }

  #clusterCommandsSender(data) {
    return new Promise((resolve, reject) => {
      if (!this.bioControllers.length) {
        return resolve(true)
      }
      data.serial = config.serial
      data.command_uuid = genUuid()
      data.type = 'command'
      this.#data_.commandUuids[data.command_uuid] = []
      // TODO: аварийный таймер (пока так)
      const waitTimer = setTimeout(() => {
        delete this.#data_.commandUuids[data.command_uuid]
        this.removeListener(`command_${data.command_uuid}`, () => {
        })
        resolve(true)
      }, 5000)
      this.on(`command_${data.command_uuid}`, (event) => {
        if (event.type === 'error') {
          delete this.#data_.commandUuids[data.command_uuid]
          this.removeListener(`command_${data.command_uuid}`, () => {
          })
          clearTimeout(waitTimer)
          return reject(Error(event.error))
        }
        this.#data_.commandUuids[data.command_uuid].push(event.serial)
        if (this.#data_.commandUuids[data.command_uuid].length === this.bioControllers.length) {
          this.removeListener(`command_${data.command_uuid}`, () => {
          })
          clearTimeout(waitTimer)
          resolve(true)
        }
      })
      this.mqtt.publish(commandTransport, JSON.stringify(data), {qos: 2})
    })
  }

  #clusterResponseSender(command_uuid) {
    const data = {}
    data.serial = config.serial
    data.type = 'response'
    data.command_uuid = command_uuid
    this.mqtt.publish(commandTransport, JSON.stringify(data), {qos: 2})
  }

  #clusterErrorSender(command_uuid, err) {
    const data = {}
    data.serial = config.serial
    data.type = 'error'
    data.command_uuid = command_uuid
    data.error = err.message
    this.mqtt.publish(commandTransport, JSON.stringify(data), {qos: 2})
  }

  async #readSelfDevices() {
    // TODO: запилить отдельный метод чтония контроллеров с устройствами хик
    const bioControllers = await BiometryModel.getBiometryControllers().then(items => items.filter((item) => item !== config.serial)).catch(e => e)
    if (bioControllers instanceof Error) {
      return this.sendError(bioControllers)
    }
    const list = await BiometryModel.getBiometriesByController(config.serial).catch(e => e)
    if (list instanceof Error) {
      return this.sendError(list)
    }

    const devices = await BiometryModel.readList(list).catch(e => Error(e))
    if (devices instanceof Error) {
      return this.sendError(list)
    }

    this.#selfDevices = devices.filter((device) => device.model.toLowerCase() === "hikvision isapi")
    this.#bioControllers = bioControllers
  }

  async #addUser(user) {
    return Promise.all(this.selfDevices.map(async (device) => {
      // Delete user if exists
      const exists = await this.#fetchUsers(device, user.uuid).catch(e => Error(e))
      if (exists instanceof Error) {
        return Promise.reject(exists)
      }
      if (JSON.parse(exists).UserInfoSearch.totalMatches > 0) {
        await this.deleteUserFromHikDevices(user.uuid)
        log.debug(`Delete exists hik user: ${user.name}`)
      }
      // Add user
      return new Promise((resolve, reject) => {
        const options = {
          uri: `http://${device.data_.ip}${HikVisionISAPI.#addUserURL}`,
          method: HikVisionISAPI.#addUserMethod,
          auth: {
            user: device.data_.login,
            pass: device.data_.password,
            sendImmediately: false
          },
          headers: {
            "content-type": "application/json"
          },
          body: JSON.stringify(HikVisionISAPI.#addUserCommandTemplate)
            .replace("{user_uuid}", suppressUuid(user.uuid))
            .replace("{name}", `${user.full_name.trim()}`)
        }
        request(options, async function (error, response, body) {
          if (!error && response.statusCode === 200) {
            resolve(body)
          } else {
            log.error(`Error for write user: ${body}`)
            reject(Error(body))
          }
        })
      })
    }))
  }

  async #addUserCard(user, card_code) {
    return Promise.all(this.selfDevices.map((device) => {
      return new Promise((resolve, reject) => {
        const options = {
          uri: `http://${device.data_.ip}${HikVisionISAPI.#addUserCardURL}`,
          method: HikVisionISAPI.#addUserCardMethod,
          auth: {
            user: device.data_.login,
            pass: device.data_.password,
            sendImmediately: false
          },
          headers: {
            "content-type": "application/json"
          },
          body: JSON.stringify(HikVisionISAPI.#addUserCardCommandTemplate)
            .replace("{user_uuid}", suppressUuid(user.uuid))
            .replace(/"{card_code}"/g, `"${card_code}"`)

        }
        request(options, async function (error, response, body) {
          if (!error && response.statusCode === 200) {
            resolve(body)
          } else {
            log.error(`Error for write user card: ${body}`)
            reject(Error(body))
          }
        })
      })
    }))
  }

  async #addBiometry(image, user) {
    return Promise.all(this.selfDevices.map((device) => {
      return new Promise((resolve, reject) => {
        const options = {
          uri: `http://${device.data_.ip}${HikVisionISAPI.#addBioPhotoURL}`,
          method: HikVisionISAPI.#addBioPhotoMethod,
          headers: {
            Connection: "keep-alive",
            Accept: "*/*"
          },
          formData: {
            'FaceDataRecord': JSON.stringify(HikVisionISAPI.#addBioPhotoCommandTemplate)
              .replace("{user_uuid}", suppressUuid(user.uuid)),
            'FaceImage': {
              'value': Buffer.from(image.image_data_raw, 'base64'),
              'options': {
                'filename': 'photo.jpg',
                'contentType': 'image/jpeg'
              }
            }
          }
        }
        request(options, function (error, res) {
          if (res.statusCode === 401) {
            let realm, nonce, qop
            const md5 = (data) => crypto.createHash('md5').update(data).digest('hex')
            const cNonce = md5(String(new Date().getTime()))
            const auth = res.headers["www-authenticate"]
            const authParamsArray = auth.slice(7).split(",")

            for (const item of authParamsArray) {
              if (item.indexOf("realm=") >= 0) {
                realm = item.substring(8, item.length - 1)
              }

              if (item.indexOf("nonce=") >= 0) {
                nonce = item.substring(8, item.length - 1)
              }

              if (item.indexOf("qop=") >= 0) {
                qop = item.substring(5, item.length - 1)
              }
            }

            const HA1 = md5(device.data_.login + ":" + realm + ":" + device.data_.password)
            const HA2 = md5(options.method + ":" + HikVisionISAPI.#addBioPhotoURL)
            const response = md5(HA1 + ":" + nonce + ":00000001:" + cNonce + ":" + qop + ":" + HA2)
            options.headers.Authorization = `Digest username="${device.data_.login}", realm="${realm}", nonce="${nonce}", uri="${HikVisionISAPI.#addBioPhotoURL}", cnonce="${cNonce}", nc=00000001, algorithm=MD5, response="${response}", qop="${qop}"`
            request(options, function (error, response, body) {
              if (!error && response.statusCode === 200) {
                resolve(body)
              } else {
                log.error(`Error for write user card: ${body}`)
                reject(Error(body))
              }
            })
          }
        })
      })
    }))
  }

  async #deleteUser(user_uuid) {
    return Promise.all(this.selfDevices.map((device) => {
      return new Promise((resolve, reject) => {
        const options = {
          uri: `http://${device.data_.ip}${HikVisionISAPI.#deleteUserURL}`,
          method: HikVisionISAPI.#deleteUserMethod,
          auth: {
            user: device.data_.login,
            pass: device.data_.password,
            sendImmediately: false
          },
          headers: {
            "content-type": "application/json"
          },
          body: JSON.stringify(HikVisionISAPI.#deleteUserCommandTemplate)
            .replace("{user_uuid}", suppressUuid(user_uuid))
        }
        request(options, function (error, response, body) {
          if (!error && response.statusCode === 200) {
            resolve(body)
          } else {
            log.error(`Error for delete user from device: ${body}`)
            reject(Error(body))
          }
        })
      })
    }))
  }

  async #fetchUsers(device, user_uuid = "") {
    return new Promise((resolve, reject) => {
      const options = {
        uri: `http://${device.data_.ip}${HikVisionISAPI.#searchUserURL}`,
        method: HikVisionISAPI.#searchUserMethod,
        auth: {
          user: device.data_.login,
          pass: device.data_.password,
          sendImmediately: false
        },
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(HikVisionISAPI.#searchUserCommandTemplate)
          .replace("{user_uuid}", suppressUuid(user_uuid))
      }
      request(options, async function (error, response, body) {
        if (!error && response.statusCode === 200) {
          resolve(body)
        } else {
          log.error(`Error for write user card: ${body}`)
          reject(Error(body))
        }
      })
    })
  }

  async addUserOnHikDevices(user_uuid, card_code, replica = true) {
    await this.#readSelfDevices().catch(e => log.error(`Read self devices: ${e.message}`))
    if (!this.selfDevices.length) {
      return
    }

    if (!card_code) {
      return Promise.reject(Error('Card code is undefined'))
    }

    const ping = await this.testConnection().catch(e => e)
    if (ping instanceof Error) {
      // Rollback
      const card = await CardModel.findById(card_code)
      if (card) {
        await card.delete()
      }
      return Promise.reject(ping)
    }

    const user = await StaffModel.findById(user_uuid).catch(e => e)
    if (user instanceof Error) {
      return Promise.reject(user)
    }

    const image = await ImageModel.findById(user.uuid).catch(e => e)
    if (image instanceof Error) {
      return Promise.reject(image)
    }

    const addUser = await this.#addUser(user).catch(e => e)
    if (addUser instanceof Error) {
      // Rollback
      await this.#deleteUser(user.uuid)
      return Promise.reject(hikError(addUser))
    }

    const addUserCard = await this.#addUserCard(user, card_code).catch(e => e)
    if (addUserCard instanceof Error) {
      // Rollback
      await this.#deleteUser(user.uuid)
      return Promise.reject(hikError(addUserCard))
    }

    const addBiometry = await this.#addBiometry(image, user).catch(e => e)
    if (addBiometry instanceof Error) {
      // Rollback
      await this.#deleteUser(user.uuid)
      return Promise.reject(hikError(addBiometry))
    }


    if (replica) {
      try {
        await this.#clusterCommandsSender({
          call: 'addUserOnHikDevices',
          user_uuid,
          card_code
        })
      } catch (err) {
        await this.#deleteUser(user.uuid)
        return Promise.reject(err)
      }
    }
    try {
      const biometryExists = await StaffBioModel.findById(user.uuid).catch(e => e)
      if (!biometryExists) {
        await new StaffBioModel({
          uuid: user.uuid,
          "Hikvision ISAPI": card_code
        }).create()
        await StaffBioModel.setCardCode(user.uuid, card_code)
      } else {
        await biometryExists.update(Object.assign(biometryExists.json(), {
          "Hikvision ISAPI": card_code
        }))
      }
    } catch (err) {
      return Promise.reject(err)
    }
    return Promise.resolve('HIKVISION APPLY')
  }

  async updateUserOnHikDevices(user_uuid, card_code, replica = true) {
    try {
      await this.deleteUserFromHikDevices(user_uuid, false)
      await this.addUserOnHikDevices(user_uuid, card_code, false)
    } catch (err) {
      return Promise.reject(err)
    }
    if (replica) {
      try {
        await this.#clusterCommandsSender({
          call: 'updateUserOnHikDevices',
          user_uuid,
          card_code
        })
      } catch (err) {
        return Promise.reject(err)
      }
    }
  }

  async addAllUsersOnHikDevices(replica = true) {
    try {
      await this.cleanUserDataFromDevices(false)
      const cardIds = await StaffBioModel.readAllIds()
      const biometry = (await StaffBioModel.readList(cardIds)).filter((item) => item.data_['Hikvision ISAPI']).map((i) => i.json())
      for (let i = 0; i < biometry.length; i++) {
        if (!biometry[i].card_code) {
          continue
        }
        await this.addUserOnHikDevices(biometry[i].uuid, biometry[i].card_code, false)
        // TODO: это должно быть снаружи
        sseEmitter.sendMessage('biometry_update', JSON.stringify({
          status: "STARTED",
          devices: this.selfDevices.map((device) => {
            return {
              status: 'STARTED',
              progress: Math.ceil((i + 1) / (biometry.length / 100)),
              device_uuid: device.data_.uuid
            }
          })
        }))
      }
      sseEmitter.sendMessage('biometry_update', JSON.stringify({
        status: "STOPPED",
        devices: this.selfDevices.map((device) => {
          return {
            status: 'STOPPED',
            progress: 100,
            device_uuid: device.data_.uuid
          }
        })
      }))
    } catch (err) {
      log.error(`Error call addAllUsersOnHikDevices: ${err.message}`)
      return Promise.reject(err)
    }
    if (replica) {
      try {
        await this.#clusterCommandsSender({
          call: 'addAllUsersOnHikDevices'
        })
      } catch (err) {
        return Promise.reject(err)
      }
    }
  }

  async cleanUserDataFromDevices(replica = true) {
    for (const device of this.selfDevices) {
      const users = await this.#fetchUsers(device).then(t => JSON.parse(t)).catch(e => e)
      if (users instanceof Error) {
        return Promise.reject(users)
      }
      log.debug(`CLEAN ALL USERS ON HIK DEVICES ${users} ${JSON.stringify(users)}`)
      const selfUserList = users?.UserInfoSearch?.UserInfo?.filter((item) => item.name !== 'admin') || []
      for (const user of selfUserList) {
        await this.#deleteUser(user.employeeNo)
        // TODO: разобраться почему без таймера не работает
        await this.sleep(10)
      }
    }
    if (replica) {
      try {
        await this.#clusterCommandsSender({
          call: 'cleanUserDataFromDevices'
        })
      } catch (err) {
        return Promise.reject(err)
      }
    }
  }

  async deleteUserFromHikDevices(user_uuid, replica = true) {
    try {
      await this.#deleteUser(user_uuid)
      if (replica) {
        await this.#clusterCommandsSender({
          call: 'deleteUserFromHikDevices',
          user_uuid
        })
      }
      return Promise.resolve(true)
    } catch (err) {
      return err
    }
  }

  sendError(error) {
    if (!(error instanceof Error)) {
      return log.debug(`sendError invalid argument! Argument must by instance of Error!`)
    }
    log.error(error.message)
    this.emit("error", error)
  }

  sendMessage(message) {
    log.debug(`sendMessage: ${message}`)
    this.emit("message", message)
  }

  sleep(time = 0) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(true)
      }, time)
    })
  }

  testConnection() {
    return Promise.all(this.selfDevices.map((device) => {
      return new Promise((resolve, reject) => {
        const options = {
          uri: `http://${device.data_.ip}/ISAPI/System/capabilities`,
          method: 'GET',
          auth: {
            user: device.data_.login,
            pass: device.data_.password,
            sendImmediately: false
          }
        }
        let r_timer = 0
        const req = request(options, async function (error, response, body) {
          clearTimeout(r_timer)
          if (!error && response.statusCode === 200) {
            resolve(body)
          } else {
            if (response.statusCode === 401) {
              log.error(`Error authentication on Hikvision Device: ${device.data_.ip}`)
              return reject(Error(`Ошибка авторизации на устройстве: ${device.data_.name} ${device.data_.ip}`))
            }
            reject(Error(body))
          }
        })
        r_timer = setTimeout(() => {
          req.abort()
          log.error(`Unsearchable device Hikvision: ${device.data_.ip}`)
          return reject(Error(`Нет связи с устройством: ${device.data_.name} ${device.data_.ip}`))
        }, 1000)
      })
    }))
  }
}

module.exports = new HikVisionISAPI()
