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
const StaffModel = require(path.join(__dirname, './staff'))
const AuditEvent = require(path.join(__dirname, './audit-event'))
const AccessEvent = require(path.join(__dirname, './access-event'))
const NotificationEvent = require(path.join(__dirname, './notification-event'))
const UserNotificationModel = require(path.join(__dirname, './user-notification'))
const AccessPointsAutomationModel = require(path.join(__dirname, './access-points-automation'))
const TtExportConfigModel = require(path.join(__dirname, './tt-export-config'))
const TtReportConfigModel = require(path.join(__dirname, './tt-report-config'))
const TmpAccessModel = require(path.join(__dirname, './tmp-access'))
const LicensePlateRecognition = require(path.join(__dirname, './license_plate_recognition'))
const R3IntegrationModel = require(path.join(__dirname, './r3-integration'))

const staffMap = {
  directories : DirectoryModel,
  cards : CardModel,
  staff_properties : StaffPropertyModel,
  staff : StaffModel,
  images : ImageModel
}

const devicesMap = {
  devices : DeviceModel,
  access_points : AccessPointModel,
  access_points_automations : AccessPointsAutomationModel,
  tmp_access : TmpAccessModel,
  'notification_events/user_defined_notifications' : UserNotificationModel
}

const skdConfigMap = {
  auth_users : AuthUserModel,
  schedules : ScheduleModel,
  access_profiles : AccessProfileModel,
  'tt_export/configs' : TtExportConfigModel,
  'tt_report/configs' : TtReportConfigModel,
  r3: R3IntegrationModel
}

const eventsMap = {
  audit : AuditEvent,
  access : AccessEvent,
  notification : NotificationEvent,
  license_plate_recognition : LicensePlateRecognition
}

const classesMap = { ...staffMap, ...devicesMap, ...skdConfigMap, ...eventsMap }

const classesFromCategory = {
  staff: staffMap,
  devices: devicesMap,
  skd_config: skdConfigMap,
  events: eventsMap
}

const models = [
  CardModel, DirectoryModel, AuthUserModel, DeviceModel,
  ScheduleModel, AccessPointModel, AccessProfileModel, StaffPropertyModel,
  StaffModel, ImageModel, UserNotificationModel, AccessPointsAutomationModel,
  TtExportConfigModel, TtReportConfigModel, TmpAccessModel, R3IntegrationModel
]
const events = [AuditEvent, AccessEvent, NotificationEvent]
const staffModels = [DirectoryModel, CardModel, StaffPropertyModel, StaffModel, ImageModel]
const devicesModels = [DeviceModel, AccessPointModel, AccessPointsAutomationModel, TmpAccessModel, UserNotificationModel]
const skdConfigModels = [
  AuthUserModel, ScheduleModel, AccessProfileModel,
  TtExportConfigModel, TtReportConfigModel, LicensePlateRecognition,
  R3IntegrationModel
]

const DATA_MODEL_KEYS = []
const DATA_MODEL_MAP = {}
models.forEach(model => {
  DATA_MODEL_MAP[model.TYPE] = model
  DATA_MODEL_KEYS.push(model.TYPE)
})

const EVENT_MODEL_KEYS = []
const EVENT_MODEL_MAP = {}
events.forEach(model => {
  EVENT_MODEL_MAP[model.TYPE] = model
  EVENT_MODEL_KEYS.push(model.TYPE)
})

const STAFF_MODEL_KEYS = []
const STAFF_MODEL_MAP = {}
staffModels.forEach(model => {
  STAFF_MODEL_MAP[model.TYPE] = model
  STAFF_MODEL_KEYS.push(model.TYPE)
})

const DEVICE_MODEL_KEYS = []
const DEVICE_MODEL_MAP = {}
devicesModels.forEach(model => {
  DEVICE_MODEL_MAP[model.TYPE] = model
  DEVICE_MODEL_KEYS.push(model.TYPE)
})

const SKD_CONFIG_MODEL_KEYS = []
const SKD_CONFIG_MODEL_MAP = {}
skdConfigModels.forEach(model => {
  SKD_CONFIG_MODEL_MAP[model.TYPE] = model
  SKD_CONFIG_MODEL_KEYS.push(model.TYPE)
})

class DataTypes {
  static get DATA_MODEL_MAP() {
    return DATA_MODEL_MAP
  }

  static get EVENT_MODEL_MAP() {
    return EVENT_MODEL_MAP
  }

  static get STAFF_MODEL_MAP() {
    return STAFF_MODEL_MAP
  }

  static get DEVICE_MODEL_MAP() {
    return DEVICE_MODEL_MAP
  }

  static get SKD_CONFIG_MODEL_MAP() {
    return SKD_CONFIG_MODEL_MAP
  }

  static get DATA_MODEL_KEYS() {
    return DATA_MODEL_KEYS
  }

  static get EVENT_MODEL_KEYS() {
    return EVENT_MODEL_KEYS
  }

  static get STAFF_MODEL_KEYS() {
    return STAFF_MODEL_KEYS
  }

  static get DEVICE_MODEL_KEYS() {
    return DEVICE_MODEL_KEYS
  }

  static get SKD_CONFIG_MODEL_KEYS() {
    return SKD_CONFIG_MODEL_KEYS
  }

  static get DATA_MODELS() {
    return models
  }

  static get classesMap() {
    return classesMap
  }

  static get staffMap() {
    return staffMap
  }

  static get devicesMap() {
    return devicesMap
  }

  static get skdConfigMap() {
    return skdConfigMap
  }

  static get eventsMap() {
    return eventsMap
  }

  static getClassFromCategory(category) {
    return classesFromCategory[category]
  }
}

module.exports = DataTypes
