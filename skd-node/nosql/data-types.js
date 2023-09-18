const CardModel = require('./card')
const DirectoryModel = require('./directory')
const AuthUserModel = require('./auth-user')
const DeviceModel = require('./device')
const ScheduleModel = require('./schedule')
const AccessPointModel = require('./access-point')
const AccessProfileModel = require('./access-profile')
const StaffPropertyModel = require('./staff-property')
const VisitorPropertyModel = require('./visitor-property')
const ImageModel = require('./image')
const StaffBioModel = require('./staff-bio')
const StaffModel = require('./staff')
const VisitorModel = require('./visitor')
const IdentifierModel = require('./identifier')
const AuditEvent = require('./audit-event')
const AccessEvent = require('./access-event')
const NotificationEvent = require('./notification-event')
const AlertsEvent = require('./alerts-event')
const UserNotificationModel = require('./user-notification')
const AccessPointsAutomationModel = require('./access-points-automation')
const TtExportConfigModel = require('./tt-export-config')
const TtReportConfigModel = require('./tt-report-config')
const TmpAccessModel = require('./tmp-access')
const LicensePlateRecognition = require('./license_plate_recognition')
const Biometry = require('./biometry')
const R3IntegrationModel = require('./r3-integration')
const OsdpLinesBackup = require('./osdp-lines-backup')
const AccessControlPlanModel = require('./access-control-plan')
const PlanImageModel = require('./access-control-plan-image')
const SKDModuleModel = require('./skd-module')

const models = [
  CardModel, DirectoryModel, AuthUserModel, DeviceModel,
  ScheduleModel, AccessPointModel, AccessProfileModel, StaffPropertyModel,
  VisitorModel, StaffModel, ImageModel, StaffBioModel, UserNotificationModel, AccessPointsAutomationModel,
  TtExportConfigModel, TtReportConfigModel, TmpAccessModel, LicensePlateRecognition,
  Biometry, R3IntegrationModel, OsdpLinesBackup, AccessControlPlanModel, PlanImageModel,
  VisitorPropertyModel, IdentifierModel, SKDModuleModel
]

const eventsModels = [AuditEvent, AccessEvent, NotificationEvent, AlertsEvent]
const staffModels = [IdentifierModel, DirectoryModel, StaffPropertyModel, StaffModel, ImageModel, StaffBioModel]
const visitorsModels = [IdentifierModel, VisitorModel, ImageModel, VisitorPropertyModel]
const devicesModels = [DeviceModel, AccessPointModel, AccessPointsAutomationModel, TmpAccessModel, UserNotificationModel]
const skdConfigModels = [
  ScheduleModel, AccessProfileModel,
  TtExportConfigModel, TtReportConfigModel, LicensePlateRecognition, Biometry,
  R3IntegrationModel, OsdpLinesBackup, AuthUserModel, AccessControlPlanModel, PlanImageModel, SKDModuleModel
]

const STAFF_MODEL_MAP = Object.fromEntries(staffModels.map(model => [model.TYPE, model]))
const VISITORS_MODEL_MAP = Object.fromEntries(visitorsModels.map(model => [model.TYPE, model]))
const DEVICE_MODEL_MAP = Object.fromEntries(devicesModels.map(model => [model.TYPE, model]))
const SKD_CONFIG_MODEL_MAP = Object.fromEntries(skdConfigModels.map(model => [model.TYPE, model]))
const EVENT_MODEL_MAP = Object.fromEntries(eventsModels.map(model => [model.TYPE, model]))
const classesMap = { ...STAFF_MODEL_MAP, ...DEVICE_MODEL_MAP, ...SKD_CONFIG_MODEL_MAP, ...EVENT_MODEL_MAP, ...VISITORS_MODEL_MAP }

const classesFromCategory = {
staff: STAFF_MODEL_MAP,
  visitors: VISITORS_MODEL_MAP,
  devices: DEVICE_MODEL_MAP,
  skd_config: SKD_CONFIG_MODEL_MAP,
  events: EVENT_MODEL_MAP
}

class DataTypes {
  static get DATA_MODELS() { return models }
  static get CLASSES_MAP() { return classesMap }

  static get events() { return eventsModels }
  static get staff() { return staffModels }
  static get visitors() { return visitorsModels }
  static get devices() { return devicesModels }
  static get skd_config() { return skdConfigModels }

  static MODELS_BY_CATEGORY(category) { return classesFromCategory[category] }

  static resolveClassByType(type) { return classesMap[type] }
}

module.exports = DataTypes
