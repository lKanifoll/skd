const router = require('express').Router()
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
const intel = require('intel')
const log = intel.getLogger('REST.API.BACKUP')
const config = require('config')
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
const db = dbManager.createConnection(config.redis_main, log)
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const replicator = require(path.join(__dirname, '../../util/replicator'))
const mqtt = require('mqtt')

const MAX_OBJECTS_IN_PACK = config.sync_objects_in_one_send || 200
const MAX_IMAGES_IN_PACK =  Math.round(MAX_OBJECTS_IN_PACK/10)

async function getImagesBackupData(res, currentPack = 0) {
  const commonData = { images : [] }
  let pushedObjects = 0
  const startObject = currentPack * MAX_IMAGES_IN_PACK
  const key = 'images'
  const currentModel = DataTypes.CLASSES_MAP[key]

  let modelIDs
  try {
    modelIDs = await currentModel.readAllIds()
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }

  if (modelIDs.length > 0) {
    const curLength = modelIDs.length

    for (let j=startObject; j<curLength; j++) {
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

        if (pushedObjects >= MAX_IMAGES_IN_PACK) {
          return commonData
        }
      }
    }
  }

  if (commonData[key].length === 0) {
    delete commonData[key]
  }

  commonData['finally'] = true
  return commonData
}

async function getBackupData(models, res, currentPack = 0) {
  const commonData = {}
  let currentObject = 0
  let pushedObjects = 0
  const startObject = currentPack * MAX_OBJECTS_IN_PACK

  for (const currentModel of models) {
    const key = currentModel.TYPE
    if (key === 'images') { continue }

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

      let startIndex = 0;
      if (currentObject < startObject) {
        startIndex = startObject - currentObject
        currentObject = startObject
      }

      const reminderObjects = MAX_OBJECTS_IN_PACK - pushedObjects + startIndex
      const commonLength = reminderObjects < curLength ? reminderObjects : curLength

      for (let j=startIndex; j<commonLength; j++) {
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
          currentObject++
        }
      }
    }

    if (commonData[key].length === 0) {
      delete commonData[key]
    }
  }

  return commonData
}

/**
 * Calculate object to be synced
 * @return {Promise<number>} promise with objects count
 */
function calculateBackupObjects(models) {
  return new Promise((resolve, reject) => {
    const multi = db.multi()
    for (const currentModel of models) {
      const key = currentModel.TYPE
      if (key === 'images' || key === 'r3') { continue }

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

function requestDevicesStatus() {
  const client = mqtt.connect(config.mqtt_server)
  client.on('connect',
    () => client.publish(
      '/' + config.serial + config.hardware_commands_topic, JSON.stringify({ type: 'STATUS' }), { qos: 2 },
      () => client.end()
    )
  )
}

router.get('/pack_size', (_req, res) => {
  res.status(200).json({ common: MAX_OBJECTS_IN_PACK, images: MAX_IMAGES_IN_PACK })
})

router.get('/pack/:number', async (req, res) => {
  const models = []

  for (const category in req.query) {
    if (category === 'replace' || category === 'params') { continue }

    models.push(...DataTypes[category])
  }

  if (models.length === 0) {
    res.status(400).json({ success: false, message: 'Not found all params' })
  }

  const commonData = await getBackupData(models, res, req.params.number)
  res.status(200).json(commonData)
})

router.get('/image_pack/:number', async (req, res) => {
  res.status(200).json(await getImagesBackupData(res, req.params.number))
})

/**
 * Get backup object and packs overall calculation
 */
router.get('/calculation', async (req, res) => {
  const models = []

  for (const category in req.query) {
    const tmp = DataTypes[category]
    if (req.query[category] && tmp) { models.push(...tmp) }
  }

  if (!models.length) {
    res.status(200).json({ objects_count: 0, packs_count: 0, max_obejcts_in_pack: MAX_OBJECTS_IN_PACK })
    return
  }

  const numObjects = (await calculateBackupObjects(models)) + (req.query && req.query.skd_config ? 2 : 0) // plus r3 integration (2 objects)

  res.status(200).json({
    objects_count: numObjects,
    packs_count: Math.ceil(numObjects/MAX_OBJECTS_IN_PACK),
    max_obejcts_in_pack: MAX_OBJECTS_IN_PACK
  })
})

router.post('/notify', (req, res) => {
  if(req.body != null && req.body.type != null) {
    switch (req.body.type) {
      case 0:
        Notifier.notify(Notifier.INFO, 'Создание бекапа началось')
        break
      case 1:
        Notifier.notify(Notifier.INFO, 'Создание бекапа завершено')
        break
      case 2:
        Notifier.notify(Notifier.INFO, 'Восстановление из бекапа началось')
        break
      case 3:
        Notifier.notify(Notifier.INFO, 'Восстановление из бекапа завершено')
        if (req.body.params) {
          if ('devices' in req.body.params) {
            replicator.onDevicesReload()
            replicator.onAccessPointUpdate()
            requestDevicesStatus()
          }

          if ('skd_config' in req.body.params) {
            replicator.onR3ConfigUpdate()
          }
        }
        break
      default:
        res.status(500).json({ success: false, message: 'Unknown notify type' })
        break
    }
    res.status(200).json({ success: true, message: 'OK' })
  } else {
    res.status(500).json({ success: false, message: 'Not found notify type' })
  }
})

router.post('/', async (req, res) => {
  const query = req.query
  let reducedClasses = {}
  for (const category in query) {
    if (category === 'replace' || category === 'params') { continue }

    reducedClasses = { ...reducedClasses, ...DataTypes.MODELS_BY_CATEGORY(category) }
  }

  const jsonContent = req.body
  const classesMap = DataTypes.CLASSES_MAP
  replicator.setIgnoreMode()

  for (const key in jsonContent) {
    if (!(key in reducedClasses)) { continue }

    const eventType = key === 'audit' || key === 'access' || key === 'notification'
    const objects = jsonContent[key]
    const currentClass = classesMap[key]
    const objectsCount = objects.length
    for (let i=0; i<objectsCount; i++) {
      const params = objects[i]
      if (currentClass) {
        try {
          if (eventType) {
            await currentClass.create(params)
          } else {
            await (new currentClass(params)).create(true)
          }
        } catch (warn) {
          log['warn'](warn)

          if (query.replace && !eventType) {
            try {
              await (new currentClass(params)).update(params, true)
            } catch (err) {
              log['error'](err)
            }
          }
        }
      } else {
        res.status(500).json({ success: false, message: `Not found ${key} class in server` })
        replicator.unsetIgnoreMode()
        return
      }
    }
  }

  replicator.unsetIgnoreMode()
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
