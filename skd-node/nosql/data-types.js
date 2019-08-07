const path = require('path')
const CardModel = require(path.join(__dirname,  './card'))
const DirectoryModel = require(path.join(__dirname, './directory'))
const AuthUserModel = require(path.join(__dirname, './auth-user'))
const DeviceModel = require(path.join(__dirname, './device'))
const ScheduleModel = require(path.join(__dirname, './schedule'))
const AccessPointModel = require(path.join(__dirname, './access-point'))
const AccessProfileModel = require(path.join(__dirname, './access-profile'))
const StaffPropertyModel = require(path.join(__dirname, './staff-property'))
const ImageModel = require(path.join(__dirname, './image'))

const models = [
  CardModel, DirectoryModel, AuthUserModel, DeviceModel,
  ScheduleModel, AccessPointModel, AccessProfileModel, StaffPropertyModel,
  ImageModel
]

const MODEL_KEYS = []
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
