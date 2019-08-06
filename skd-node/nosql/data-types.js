const path = require('path')
const CardModel = require(path.join(__dirname,  './card'))
const DirectoryModel = require(path.join(__dirname, './directory'))
const AuthUserModel = require(path.join(__dirname, './auth-user'))
const DeviceModel = require(path.join(__dirname, './device'))

const models = [
  CardModel, DirectoryModel, AuthUserModel, DeviceModel
]

const MODEL_KEYS = models.map(model => model.TYPE)
const MODEL_MAP = {}
models.forEach(model => {
  MODEL_MAP[model.TYPE] = model
  MODEL_KEYS.push(model.TYPE)
})

class DataTypes {
  static get MODEL_MAP() {
    return MODEL_MAP
  }

  static get MODEL_KEYS() {
    return MODEL_KEYS
  }

  static get MODELS() {
    return MODELS
  }
}

module.exports = DataTypes
