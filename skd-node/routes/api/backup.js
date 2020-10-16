const router = require('express').Router()
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
const intel = require('intel')
const log = intel.getLogger('REST.API.BACKUP')
const config = require('config')
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
const db = dbManager.createConnection(config.redis_main, log)
const replicator = require(path.join(__dirname, '../../util/replicator'))

const MAX_OBJECTS_IN_PACK = config.sync_objects_in_one_send || 200
const IMAGES_IN_ONE_SEND =  Math.round(MAX_OBJECTS_IN_PACK/10)

//TODO dobavit opovechenie o nachale/okonchanii backupa (notify)

async function getImagesBackupData(res, currentPack = -1) {
  const commonData = { images : [] }
  let currentObject = 0
  let pushedObjects = 0
  const startObject = currentPack * IMAGES_IN_ONE_SEND
  const key = 'images'
  const currentModel = DataTypes.classesMap[key]

  let modelIDs
  try {
    modelIDs = await currentModel.readAllIds()
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }

  if (modelIDs.length > 0) {
    const curLength = modelIDs.length

    for (let j=0; j<curLength; j++) {
      if (currentObject < startObject) {
        currentObject++
        continue
      }
      let models
      try {
        models = await currentModel.readList([modelIDs[j]])
      } catch (err) {
        res.status(500).json({ success: false, message: err.message })
      }

      const tempModels = models.map(model => { return model.json() })
      for (let g=0; g<tempModels.length; g++) {
        commonData[key].push(tempModels[g])
        pushedObjects++

        if (pushedObjects >= MAX_OBJECTS_IN_PACK) {
          return commonData
        }
      }
    }
  }

  if (commonData[key].length === 0) {
    delete commonData[key]
  }

  return commonData
}

async function getBackupData(commonModels, commonMaps, res, currentPack = -1) {
  const commonData = {}
  let currentObject = 0
  let pushedObjects = 0
  const startObject = currentPack * MAX_OBJECTS_IN_PACK

  const ALL_BACKUP_TYPES = commonModels.length
  for (let backupType = 0; backupType < ALL_BACKUP_TYPES; backupType++) {
    const currentType = commonModels[backupType]
    const currentMap = commonMaps[backupType]
    const commonLength = currentType.length

    for (let i=0; i<commonLength; i++) {
      const key = currentType[i]
      if (key === 'images') { continue }

      const currentModel = currentMap[key]
      commonData[key] = []

      let modelIDs
      try {
        modelIDs = await currentModel.readAllIds()
      } catch (err) {
        res.status(500).json({ success: false, message: err.message })
      }

      if (modelIDs.length > 0) {
        const curLength = modelIDs.length

        if (currentObject + curLength < startObject) {
          currentObject += curLength
          if (commonData[key].length === 0) {
            delete commonData[key]
          }
          continue
        }

        for (let j=0; j<curLength; j++) {
          if (currentObject < startObject) {
            currentObject++
            continue
          }
          let models
          try {
            models = await currentModel.readList([modelIDs[j]])
          } catch (err) {
            res.status(500).json({ success: false, message: err.message })
          }

          const tempModels = models.map(model => { return model.json() })
          for (let g=0; g<tempModels.length; g++) {
            commonData[key].push(tempModels[g])
            pushedObjects++

            if (pushedObjects >= MAX_OBJECTS_IN_PACK) {
              return commonData
            }
          }
        }
      }

      if (commonData[key].length === 0) {
        delete commonData[key]
      }
    }
  }

  return commonData
}

/**
 * Calculate object to be synced
 * @return {Promise<number>} promise with objects count
 */
function calculateBackupObjects(models, maps) {
  return new Promise((resolve, reject) => {
    const multi = db.multi()
    const ALL_BACKUP_TYPES = models.length
    for (let backupType = 0; backupType < ALL_BACKUP_TYPES; backupType++) {
      const currentType = models[backupType]
      const currentMap = maps[backupType]
      const commonLength = currentType.length

      for (let i = 0; i < commonLength; i++) {
        const key = currentType[i]
        if (key === 'images') { continue }
        const currentModel = currentMap[key]

        if (key === 'audit' || key === 'access' || key === 'notification') {
          multi.select(config.redis_journal.db)
          multi.zcount(key, '-inf', '+inf')
        } else if (key === 'devices') {
          multi.select(config.redis_config.db)
          multi.llen(currentModel.LIST_KEY)
        } else {
          multi.select(config.redis_main.db)
          multi.llen(currentModel.LIST_KEY)
        }
      }
    }

    multi.select(config.redis_main.db)
    multi.exec((err, res) => {
      log.debug(`${JSON.stringify(res)}`)
      if (err) { return reject(new Error(`Error calculating sync objects count: ${err}`)) }
      resolve(res.reduce((acc, value) => {
        acc = acc === 'OK' ? 0 : acc
        return typeof value === 'number' ? acc + value : acc
      }))
    })
  })
}

router.get('/pack_size', (req, res) => {
  res.status(200).json({ common: MAX_OBJECTS_IN_PACK, images: IMAGES_IN_ONE_SEND })
})

router.get('/pack/:number', async (req, res) => {
  const params = req.query
  const commonModels = []
  const commonMaps = []

  if (params == null) {
    commonModels.push(DataTypes.DATA_MODEL_KEYS)
    commonModels.push(DataTypes.EVENT_MODEL_KEYS)
    commonMaps.push(DataTypes.DATA_MODEL_MAP)
    commonMaps.push(DataTypes.EVENT_MODEL_MAP)
  } else {
    if (!params.events && !params.staff && !params.devices && !params.skd_config) {
      res.status(400).json({ success: false, message: 'Not found all params' })
    }

    if (params.staff) { commonModels.push(DataTypes.STAFF_MODEL_KEYS); commonMaps.push(DataTypes.STAFF_MODEL_MAP) }
    if (params.devices) { commonModels.push(DataTypes.DEVICE_MODEL_KEYS); commonMaps.push(DataTypes.DEVICE_MODEL_MAP) }
    if (params.skd_config) { commonModels.push(DataTypes.SKD_CONFIG_MODEL_KEYS); commonMaps.push(DataTypes.SKD_CONFIG_MODEL_MAP) }
    if (params.events) { commonModels.push(DataTypes.EVENT_MODEL_KEYS); commonMaps.push(DataTypes.EVENT_MODEL_MAP) }
  }
  const commonData = await getBackupData(commonModels, commonMaps, res, req.params.number)
  if ((params == null || params.devices) && req.params.number == 0) {
    commonData['vpn_members'] = replicator.vpn_members
  }
  res.status(200).json(commonData)
})

router.get('/image_pack/:number', async (req, res) => {
  res.status(200).json(await getImagesBackupData(res, req.params.number))
})

router.get('/', async (req, res) => {
  const params = req.query
  const commonModels = []
  const commonMaps = []

  if (params == null) {
    commonModels.push(DataTypes.DATA_MODEL_KEYS)
    commonModels.push(DataTypes.EVENT_MODEL_KEYS)
    commonMaps.push(DataTypes.DATA_MODEL_MAP)
    commonMaps.push(DataTypes.EVENT_MODEL_MAP)
  } else {
    if (!params.events && !params.staff && !params.devices && !params.skd_config) {
      res.status(400).json({ success: false, message: 'Not found all params' })
    }

    if (params.staff) { commonModels.push(DataTypes.STAFF_MODEL_KEYS); commonMaps.push(DataTypes.STAFF_MODEL_MAP) }
    if (params.devices) { commonModels.push(DataTypes.DEVICE_MODEL_KEYS); commonMaps.push(DataTypes.DEVICE_MODEL_MAP) }
    if (params.skd_config) { commonModels.push(DataTypes.SKD_CONFIG_MODEL_KEYS); commonMaps.push(DataTypes.SKD_CONFIG_MODEL_MAP) }
    if (params.events) { commonModels.push(DataTypes.EVENT_MODEL_KEYS); commonMaps.push(DataTypes.EVENT_MODEL_MAP) }
  }

  const countOfObjects = await calculateBackupObjects(commonModels, commonMaps)
  if (countOfObjects / MAX_OBJECTS_IN_PACK <= 1) {
    const commonData = await getBackupData(commonModels, commonMaps, res)
    if (params == null || params.devices) {
      commonData['vpn_members'] = replicator.vpn_members
    }
    res.status(200).json(commonData)
  } else {
    res.status(200).json({ success : true, count: countOfObjects })
  }
})

router.post('/', async (req, res) => {
  const jsonContent = req.body
  const classesMap = DataTypes.classesMap

  if (jsonContent['vpn_members'] != null) {
    // const multi = db.multi()
    // const newMembers = jsonContent['vpn_members'].filter(serial => serial !== config.serial)
    // multi.select(config.redis_replica_queue.db)
    delete jsonContent['vpn_members']
  }

  for (const key in jsonContent) {
    const objects = jsonContent[key]
    const currentClass = classesMap[key]
    const objectsCount = objects.length
    for (let i=0; i<objectsCount; i++) {
      const params = objects[i]
      if (currentClass) {
        try {
          if (key !== 'audit' && key !== 'access' && key !== 'notification') {
            await (new currentClass(params)).create(true)
          } else {
            await currentClass.create(params)
          }
        } catch (err) {
          log['error'](err)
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
