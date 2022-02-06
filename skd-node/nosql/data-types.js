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
const StaffBioModel = require(path.join(__dirname, './staff-bio'))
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
const Biometry = require(path.join(__dirname, './biometry'))
const R3IntegrationModel = require(path.join(__dirname, './r3-integration'))
const OsdpLinesBackup = require(path.join(__dirname, './osdp-lines-backup'))
const AccessControlPlanModel = require(path.join(__dirname, './access-control-plan'))
const PlanImageModel = require(path.join(__dirname, './access-control-plan-image'))

const models = [
  CardModel, DirectoryModel, AuthUserModel, DeviceModel,
  ScheduleModel, AccessPointModel, AccessProfileModel, StaffPropertyModel,
  StaffModel, ImageModel, StaffBioModel, UserNotificationModel, AccessPointsAutomationModel,
  TtExportConfigModel, TtReportConfigModel, TmpAccessModel, LicensePlateRecognition,
  Biometry, R3IntegrationModel, OsdpLinesBackup, AccessControlPlanModel, PlanImageModel
]

const eventsModels = [AuditEvent, AccessEvent, NotificationEvent]
const staffModels = [CardModel, DirectoryModel, StaffPropertyModel, StaffModel, ImageModel, StaffBioModel]
const devicesModels = [DeviceModel, AccessPointModel, AccessPointsAutomationModel, TmpAccessModel, UserNotificationModel]
const skdConfigModels = [
  ScheduleModel, AccessProfileModel,
  TtExportConfigModel, TtReportConfigModel, LicensePlateRecognition, Biometry,
  R3IntegrationModel, OsdpLinesBackup, AuthUserModel, AccessControlPlanModel, PlanImageModel
]

const STAFF_MODEL_MAP = Object.fromEntries(staffModels.map(model => [model.TYPE, model]))
const DEVICE_MODEL_MAP = Object.fromEntries(devicesModels.map(model => [model.TYPE, model]))
const SKD_CONFIG_MODEL_MAP = Object.fromEntries(skdConfigModels.map(model => [model.TYPE, model]))
const EVENT_MODEL_MAP = Object.fromEntries(eventsModels.map(model => [model.TYPE, model]))
const classesMap = { ...STAFF_MODEL_MAP, ...DEVICE_MODEL_MAP, ...SKD_CONFIG_MODEL_MAP, ...EVENT_MODEL_MAP }

const classesFromCategory = {
  staff: STAFF_MODEL_MAP,
  devices: DEVICE_MODEL_MAP,
  skd_config: SKD_CONFIG_MODEL_MAP,
  events: EVENT_MODEL_MAP
}

class DataTypes {
  static get DATA_MODELS() { return models }
  static get CLASSES_MAP() { return classesMap }

  static get events() { return eventsModels }
  static get staff() { return staffModels }
  static get devices() { return devicesModels }
  static get skd_config() { return skdConfigModels }

  static MODELS_BY_CATEGORY(category) { return classesFromCategory[category] }

  static resolveClassByType(type) { return classesMap[type] }
}

module.exports = DataTypes
