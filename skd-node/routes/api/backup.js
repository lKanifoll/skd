const router = require('express').Router()
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
const intel = require('intel')
const log = intel.getLogger('REST.API.BACKUP')

//classes to map *****************************************
const DirectoryModel = require(path.join(__dirname, '../../nosql/directory'))
const CardModel = require(path.join(__dirname, '../../nosql/card'))
const StaffPropertyModel = require(path.join(__dirname, '../../nosql/staff-property'))
const StaffModel = require(path.join(__dirname, '../../nosql/staff'))
const ImageModel = require(path.join(__dirname, '../../nosql/image'))
const DeviceModel = require(path.join(__dirname, '../../nosql/device'))
const AccessPointModel = require(path.join(__dirname, '../../nosql/access-point'))
const AccessPointsAutomationModel = require(path.join(__dirname, '../../nosql/access-points-automation'))
const TmpAccessModel = require(path.join(__dirname, '../../nosql/tmp-access'))
const UserNotificationModel = require(path.join(__dirname, '../../nosql/user-notification'))
const AuthUserModel = require(path.join(__dirname, '../../nosql/auth-user'))
const ScheduleModel = require(path.join(__dirname, '../../nosql/schedule'))
const AccessProfileModel = require(path.join(__dirname, '../../nosql/access-profile'))
const TtExportConfigModel = require(path.join(__dirname, '../../nosql/tt-export-config'))
const TtReportConfigModel = require(path.join(__dirname, '../../nosql/tt-report-config'))
const AuditEvent = require(path.join(__dirname, '../../nosql/audit-event'))
const AccessEvent = require(path.join(__dirname, '../../nosql/access-event'))
const NotificationEvent = require(path.join(__dirname, '../../nosql/notification-event'))
//********************************************************

async function getBackupData(commonModels, commonMaps, res) {
  const commonData = {}

  const ALL_BACKUP_TYPES = commonModels.length
  for (let backupType = 0; backupType < ALL_BACKUP_TYPES; backupType++) {
    const commonLength = commonModels[backupType].length

    for (let i=0; i<commonLength; i++) {
      const key = commonModels[backupType][i]
      const currentModel = commonMaps[backupType][key]
      commonData[key] = {}

      let modelIDs
      try {
        modelIDs = await currentModel.readAllIds()
      } catch (err) {
        res.status(500).json({ success: false, message: err.message })
      }

      if (modelIDs.length > 0) {
        const curLength = modelIDs.length
        for (let j=0; j<curLength; j++) {
          let models
          try {
            models = await currentModel.readList([modelIDs[j]])
          } catch (err) {
            res.status(500).json({ success: false, message: err.message })
          }

          const tempModels = models.map(model => { return model.json() })
          if (tempModels.length > 0) {
            commonData[key][modelIDs[j]] = tempModels.length === 1 ? tempModels[0] : tempModels
          }
        }
      }

      if (Object.keys(commonData[key]).length === 0) {
        delete commonData[key]
      }
    }
  }

  return commonData
}

router.get('/', async (req, res) => {
  const commonModels = [DataTypes.DATA_MODEL_KEYS, DataTypes.EVENT_MODEL_KEYS]
  const commonMaps = [DataTypes.DATA_MODEL_MAP, DataTypes.EVENT_MODEL_MAP]
  const commonData = await getBackupData(commonModels, commonMaps, res)
  res.status(200).json(commonData)
})

router.post('/', async (req, res) => {
  const params = req.body
  if (!params.events && !params.staff && !params.devices && !params.skd_config) {
    res.status(400).json({ success: false, message: 'Not found all params' })
  }

  const commonModels = []
  const commonMaps = []

  if (params.staff) { commonModels.push(DataTypes.STAFF_MODEL_KEYS); commonMaps.push(DataTypes.STAFF_MODEL_MAP) }
  if (params.devices) { commonModels.push(DataTypes.DEVICE_MODEL_KEYS); commonMaps.push(DataTypes.DEVICE_MODEL_MAP) }
  if (params.skd_config) { commonModels.push(DataTypes.SKD_CONFIG_MODEL_KEYS); commonMaps.push(DataTypes.SKD_CONFIG_MODEL_MAP) }
  if (params.events) { commonModels.push(DataTypes.EVENT_MODEL_KEYS); commonMaps.push(DataTypes.EVENT_MODEL_MAP) }

  const commonData = await getBackupData(commonModels, commonMaps, res)

  res.status(200).json(commonData)
})


const classesMap = {
  //staff:
  directories : DirectoryModel,
  cards : CardModel,
  staff_properties : StaffPropertyModel,
  staff : StaffModel,
  images : ImageModel,
  //devices:
  devices : DeviceModel,
  access_points : AccessPointModel,
  access_points_automations : AccessPointsAutomationModel,
  tmp_access : TmpAccessModel,
  'notification_events/user_defined_notifications' : UserNotificationModel,
  //skd_config:
  auth_users : AuthUserModel,
  schedules : ScheduleModel,
  access_profiles : AccessProfileModel,
  'tt_export/configs' : TtExportConfigModel,
  'tt_report/configs' : TtReportConfigModel,
  //events:
  audit : AuditEvent,
  access : AccessEvent,
  notification : NotificationEvent
}

router.put('/', async (req, res) => {
  const jsonContent = req.body
  for (const key in jsonContent) {
    const category = jsonContent[key]
    for (const id in category) {
      const currentClass = classesMap[key]
      const params = category[id]
      if (currentClass) {
        try {
          if (key !== 'audit' && key !== 'access' && key !== 'notification') {
            await (new currentClass(params)).create(true)
          } else {
            await currentClass.create(params)
          }
        } catch (err) {
          log.error(err)
        }
      } else {
        res.status(500).json({ success: false, message: `Not found ${key} class in server` })
        return
      }
    }
  }

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
