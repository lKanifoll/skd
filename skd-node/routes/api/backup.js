const router = require('express').Router()
// const intel = require('intel')
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
// const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
// const config = require('config')
// const log = intel.getLogger('REST.DATA_BACKUP')
// const db = dbManager.createConnection(config.redis_main, log)

// const OBJECTS_IN_ONE_SEND = config.sync_objects_in_one_send || 200
// const IMAGES_IN_ONE_SEND =  Math.round(OBJECTS_IN_ONE_SEND/10)

router.get('/', async (req, res) => {
  const commonData = {}
  const commonModels = [DataTypes.DATA_MODEL_KEYS, DataTypes.EVENT_MODEL_KEYS]
  const commonMaps = [DataTypes.DATA_MODEL_MAP, DataTypes.EVENT_MODEL_MAP]
  const ALL_BACKUP_TYPES = 2

  for (let backupType = 0; backupType < ALL_BACKUP_TYPES; backupType++) {
    const commonLength = commonModels[backupType].length

    for (let i=0; i<commonLength; i++) {
      const key = commonModels[backupType][i]
      const currentModel = commonMaps[backupType][key]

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

          const IDsData = models.map(model => { return model.json() })
          const structure = {}
          structure[modelIDs[j]] = IDsData
          modelIDs[j] = structure
        }
        commonData[key] = modelIDs
      }
    }
  }

  res.status(200).json(commonData)
})

module.exports = router
