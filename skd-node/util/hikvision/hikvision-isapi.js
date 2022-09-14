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
const sseEmitter = require('../../util/sse-emitter')
const suppressUuid = (uuid) => uuid.replace(/-/g, '')
// TODO: реплики
// TODO: reject as error для трассировки стека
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
  }

  get selfDevices() {
    return this.#data_.selfDevices
  }

  set #selfDevices(devices) {
    this.#data_.selfDevices = devices
  }

  async #readSelfDevices() {
    const list = await BiometryModel.getBiometriesByController(config.serial).catch(e => e)
    if (list instanceof Error) {
      return this.sendError(list)
    }

    const devices = await BiometryModel.readList(list).catch(e => Error(e))
    if (devices instanceof Error) {
      return this.sendError(list)
    }

    this.#selfDevices = devices.filter((device) => device.model.toLowerCase() === "hikvision isapi")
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
            reject(body)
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
            reject(body)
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
                reject(body)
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
            reject(body)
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
          reject(body)
        }
      })
    })
  }

  async addUserOnHikDevices(user_uuid, card_code) {
    await this.#readSelfDevices().catch(e => log.error(`Read self devices: ${e.message}`))
    const ping = await this.testConnection().catch(e => e)
    if (ping instanceof Error) {
      return ping
    }
    if (!card_code) {
      return Promise.reject('Card code is undefined')
    }

    const user = await StaffModel.findById(user_uuid).catch(e => e)
    if (user instanceof Error) {
      return user
    }

    const image = await ImageModel.findById(user.uuid).catch(e => e)
    if (image instanceof Error) {
      return image
    }

    const addUser = await this.#addUser(user).catch(e => Error(e))
    if (addUser instanceof Error) {
      // Rollback
      this.#deleteUser(user).catch(e => Error(e))
      return addUser
    }

    const addUserCard = await this.#addUserCard(user, card_code).catch(e => Error(e))
    if (addUserCard instanceof Error) {
      // Rollback
      this.#deleteUser(user).catch(e => Error(e))
      return addUserCard
    }

    const addBiometry = await this.#addBiometry(image, user).catch(e => Error(e))
    if (addBiometry instanceof Error) {
      // Rollback
      this.#deleteUser(user).catch(e => Error(e))
      return addBiometry
    }

    // TODO: отоадка работы с несколькими разными считками, должен быть единый card_code
    const biometryExists = await StaffBioModel.findById(user.uuid).catch(e => e)
    if (!biometryExists) {
      await new StaffBioModel({
        uuid: user.uuid,
        "Hikvision ISAPI": card_code
      }).create()
      await StaffBioModel.setCardCode(user.uuid, card_code)
    } else {
      biometryExists.update(Object.assign(biometryExists.json(), {
        "Hikvision ISAPI": card_code
      }))
    }
    return 'HIKVISION APPLY'
  }

  async updateUserOnHikDevices(user_uuid, card_code) {
    // TODO: handle errors
    await this.deleteUserFromHikDevices(user_uuid)
    await this.addUserOnHikDevices(user_uuid, card_code)
  }

  async addAllUsersOnHikDevices() {
    await this.deleteAllUsersFromHikDevices()
    const cardIds = await StaffBioModel.readAllIds()
    const biometry = (await StaffBioModel.readList(cardIds)).filter((item) => item.data_['Hikvision ISAPI']).map((i) => i.json())
    for (let i = 0; i < biometry.length; i++) {
      await this.addUserOnHikDevices(biometry[i].uuid, biometry[i].card_code)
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
      await new Promise((resolve) => {
        setTimeout(() => {
          resolve(true)
        }, 1000)
      })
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
  }

  // TODO: Добавить метод очистки контроллера от всех кроме админа по uuid
  async deleteAllUsersFromHikDevices() {
    const cardIds = await StaffBioModel.readAllIds()
    const biometry = (await StaffBioModel.readList(cardIds)).filter((item) => item.data_['Hikvision ISAPI']).map((i) => i.json())
    for (let i = 0; i < biometry.length; i++) {
      await this.deleteUserFromHikDevices(biometry[i].uuid)
    }
  }

  // TODO: удалять всю биометрию юзверей
  async cleanUserDataFromDevices() {
  }

  async deleteUserFromHikDevices(user_uuid) {
    return this.#deleteUser(user_uuid).catch(e => Error(e))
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
            reject(body)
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