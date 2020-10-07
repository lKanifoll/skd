const router = require('express').Router()
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
const intel = require('intel')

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

router.put('/', async (req, res) => {
  const jsonContent = req.body
  // console.log('content: ', jsonContent)
  const log = intel.getLogger('REST.API.BACKUP')
  // log.error('backup content')
  // log.error(jsonContent)
  for (const key in jsonContent) {
    const category = jsonContent[key]
    for (const id in category) {
      // const obj = category[id]
      // const args = {}
     /* for (const obj_key in obj) {
        const param = obj[obj_key]

        if (typeof param === 'object') {
          //write value of array to new index by obj_key of param (common_key:obj_key hmset)
          const arrayIndex = `${key}:${id}:${obj_key}`

        } else {
          args[obj_key] = param
        }
      }*/

      // if (Object.keys(args).length !== 0) {
      //   //write hmset args by lua-script and index
      //   const index = `${key}:${id}`
      //
      // }
    }
  }

  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
