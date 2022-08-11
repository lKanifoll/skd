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

  static get #addUserCommandTemplate() {
    return {
      "UserInfo": {
        "employeeNo": "{card_code}",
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
        ],
        "PersonInfoExtends": [
          {
            "id": 1,
            "value": "{user_uuid}"
          }
        ]
      }
    }
  }

  static get #addUserCardCommandTemplate() {
    return {
      "CardInfo": {
        "employeeNo": "{card_code}",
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
          "employeeNo": "{card_code}"
        }]
      }
    }
  }

  static get #addBioPhotoCommandTemplate() {
    return {
      "faceLibType": "blackFD",
      "FDID": "1",
      "FPID": "{card_code}",
      "saveFacePic": true
    }
  }

  static get #fetchAllUsersCommandTemplate() {
    return {}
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

  async #addUser(user, card_code) {
    await this.#readSelfDevices()
    await Promise.all(this.selfDevices.map((device) => {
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
            .replace("{card_code}", card_code)
            .replace("{name}", `${user.full_name}`)
            .replace("{user_uuid}", `${user.uuid}`)
        }
        request(options, async function (error, response, body) {
          if (!error && response.statusCode === 200) {
            if (!await StaffBioModel.findById(user.uuid)) {
              await new StaffBioModel({
                uuid: user.uuid,
                "Hikvision ISAPI": card_code
              }).create()
              await StaffBioModel.setCardCode(user.uuid, card_code)
            }
            resolve(body)
          } else {
            log.error(`Error for write user: ${body}`)
            reject(body)
          }
        })
      })
    }))
  }

  async #addUserCard(card_code) {
    await Promise.all(this.selfDevices.map((device) => {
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

  async #addBiometry(image, card_code) {
    await Promise.all(this.selfDevices.map((device) => {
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
              .replace("{card_code}", card_code),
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

  async addUserOnHikDevices(user_uuid, card_code) {
    const user = await StaffModel.findById(user_uuid).catch(e => e)
    if (user instanceof Error) {
      return user
    }

    const image = await ImageModel.findById(user.uuid).catch(e => e)
    if (image instanceof Error) {
      return image
    }

    const action = Promise.all([
      await this.#addUser(user, card_code),
      await this.#addUserCard(card_code),
      await this.#addBiometry(image, card_code)
    ])
      .then(() => 'HIKVISION APPLY')
      .catch(async error => Error(error))
    if (action instanceof Error) {
      // Rollback
      this.deleteUserFromHikDevices(user_uuid).catch(e => e)
    }

    return action
  }

  async addAllUsersOnHikDevices() {
  }

  async deleteUserFromHikDevices(user_uuid) {
    const staff_bio = await StaffBioModel.findById(user_uuid)
    const card_code = staff_bio.data_["Hikvision ISAPI"]
    if (!card_code) {
      return
    }
    await Promise.all(this.selfDevices.map((device) => {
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
            .replace("{card_code}", card_code)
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

  async deleteAllUsersFromDevices() {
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
}

module.exports = new HikVisionISAPI()