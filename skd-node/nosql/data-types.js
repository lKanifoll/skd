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

const models = [
  CardModel, DirectoryModel, AuthUserModel, DeviceModel,
  ScheduleModel, AccessPointModel, AccessProfileModel, StaffPropertyModel,
  StaffModel, ImageModel, UserNotificationModel, AccessPointsAutomationModel,
  TtExportConfigModel, TtReportConfigModel, TmpAccessModel, R3IntegrationModel
]

const eventsModels = [AuditEvent, AccessEvent, NotificationEvent]
const staffModels = [CardModel, DirectoryModel, StaffPropertyModel, StaffModel, ImageModel]
const devicesModels = [DeviceModel, AccessPointModel, AccessPointsAutomationModel, TmpAccessModel, UserNotificationModel]
const skdConfigModels = [
  AuthUserModel, ScheduleModel, AccessProfileModel,
  TtExportConfigModel, TtReportConfigModel, LicensePlateRecognition,
  R3IntegrationModel
]

const classesMap = {
  ...Object.fromEntries(staffModels.map(model => [model.TYPE, model])),
  ...Object.fromEntries(devicesModels.map(model => [model.TYPE, model])),
  ...Object.fromEntries(skdConfigModels.map(model => [model.TYPE, model])),
  ...Object.fromEntries(eventsModels.map(model => [model.TYPE, model]))
}

class DataTypes {
  static get DATA_MODELS() { return models }
  static get events() { return eventsModels }
  static get staff() { return staffModels }
  static get devices() { return devicesModels }
  static get skd_config() { return skdConfigModels }
  static get CLASSES_MAP() { return classesMap }

}

module.exports = DataTypes
