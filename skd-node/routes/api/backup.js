const router = require('express').Router()
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
const intel = require('intel')
const config = require('config')
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const replicator = require(path.join(__dirname, '../../util/replicator'))
const mqtt = require('mqtt')

const MAX_OBJECTS_IN_PACK = config.sync_objects_in_one_send || 200
const MAX_IMAGES_IN_PACK =  Math.round(MAX_OBJECTS_IN_PACK/10)
const db = dbManager.createConnection(config.redis_main, intel.getLogger('REST.API.BACKUP'))

async function getImagesBackupData(currentPack = 0) {
  const packData = { images : [] }
  let pushedObjects = 0
  const startObject = currentPack * MAX_IMAGES_IN_PACK
  const key = 'images'
  const currentModel = DataTypes.CLASSES_MAP[key]

  const modelIDs = await currentModel.readAllIds()

  if (modelIDs.length > 0) {
    const curLength = modelIDs.length

    for (let j = startObject; j < curLength; ++j) {
      const models = await currentModel.readList([modelIDs[j]])

      const tempModels = models.map(model => { return model.json() })
      for (let g=0; g<tempModels.length; g++) {
        packData[key].push(tempModels[g])
        pushedObjects++

        if (pushedObjects >= MAX_IMAGES_IN_PACK) {
          return packData
        }
      }
    }
  }

  if (packData[key].length === 0) {
    delete packData[key]
  }

  packData['finally'] = true
  return packData
}

async function getBackupData(models, currentPack = 0) {
  const packData = {}
  let currentObject = 0
  let pushedObjects = 0
  const startObject = currentPack * MAX_OBJECTS_IN_PACK

  for (const currentModel of models) {
    const key = currentModel.TYPE
    if (key === 'images') { continue }

    packData[key] = []
    const modelIDs = await currentModel.readAllIds()

    if (modelIDs.length > 0) {
      const curLength = modelIDs.length

      if (currentObject + curLength < startObject) {
        currentObject += curLength
        if (packData[key].length === 0) {
          delete packData[key]
        }
        continue
      }

      let startIndex = 0
      if (currentObject < startObject) {
        startIndex = startObject - currentObject
        currentObject = startObject
      }

      const objectsLeft = MAX_OBJECTS_IN_PACK - pushedObjects
      const canRead = curLength - startIndex

      if (objectsLeft <= canRead) {
        const models = await currentModel.readList(modelIDs.slice(startIndex, startIndex + objectsLeft))
        packData[key].push(...models.map(model => model.json()))
        return packData
      }

      const models = await currentModel.readList(modelIDs.slice(startIndex))
      packData[key].push(...models.map(model => model.json()))
      pushedObjects += canRead
      currentObject += canRead
    }

    if (packData[key].length === 0) {
      delete packData[key]
    }
  }

  return packData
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
      if (key === 'images' || key === 'r3' || key === 'osdp_lines_backup') { continue }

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
      if (err) { return reject(new Error(`Error calculating objects count: ${err}`)) }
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
    const tmp = DataTypes[category]
    if (tmp) { models.push(...DataTypes[category]) }
  }

  if (models.length === 0) {
    res.status(200).json({})
    return
  }

  try {
    res.status(200).json(await getBackupData(models, req.params.number))
  } catch (err) {
    res.status(500).json({ success: false, message: `Error reading models from db: ${err.message}` })
  }
})

router.get('/image_pack/:number', async (req, res) => {
  const log = intel.getLogger('REST.API.BACKUP.IMAGE_PACK.POST')

  const id = Number.parseInt(req.params.number, 10)
  if (Number.isNaN(id) || id < 0) {
    log.error(`${req.params.number} is not a valid pack number`)
    res.status(400).json({ success: false, message: 'Pack number must be integer not less than zero' })
    return
  }

  try {
    res.status(200).json(await getImagesBackupData(req.params.number))
  } catch (err) {
    log.error(`Error reading image pack ${id}: ${err.message}`)
    res.status(500).json({ success: false, message: err.message })
  }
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

  const numObjects = (await calculateBackupObjects(models)) + (req.query && req.query.skd_config ? 3 : 0) // plus r3 integration and osdp lines backup (3 objects)

  res.status(200).json({
    objects_count: numObjects,
    packs_count: Math.ceil(numObjects/MAX_OBJECTS_IN_PACK),
    max_obejcts_in_pack: MAX_OBJECTS_IN_PACK
  })
})

router.post('/notify/:type', (req, res) => {
  const type = Number.parseInt(req.params.type, 10)
  switch (type) {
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
      break
    default:
      res.status(400).json({ success: false, message: 'Unexpected notification type' })
      return
  }

  res.status(200).json({ success: true, message: 'OK' })
})

router.post('/pack', async (req, res) => {
  const log = intel.getLogger('REST.API.BACKUP.POST')

  log.info('Importing next data chunk')

  const query = req.query
  let importClasses = {}
  for (const category in query) {
    if (category === 'replace') { continue }
    importClasses = { ...importClasses, ...DataTypes.MODELS_BY_CATEGORY(category) }
  }

  const jsonContent = req.body
  replicator.setIgnoreMode()

  try {
    for (const key in jsonContent) {
      if (!(key in importClasses)) { continue }

      const isEvent = key === 'audit' || key === 'access' || key === 'notification'
      const objects = jsonContent[key]

      log.debug(`Importing ${objects.length} objects of type ${key}`)

      const CurrentClass = DataTypes.resolveClassByType(key)
      if (!CurrentClass) {
        log.warn(`Unexpected object type: ${key}`)
        continue
      }

      for (const params of objects) {
        try {
          if (isEvent) {
            await CurrentClass.create(params)
          } else {
            await (new CurrentClass(params)).create(true)
          }
        } catch (err) {
          if (query.replace && !isEvent) {
            try {
              await (new CurrentClass(params)).update(params, true)
            } catch (err) {
              log.warn(`Error updating instance of ${key}: ${err.message}`)
            }
          } else {
            log.warn(`Error creating instance of ${key}: ${err.message}`)
          }
        }
      }

      if (key === 'devices') {
        replicator.onDevicesReload()
        replicator.onAccessPointUpdate()
        requestDevicesStatus()
      } else if (key === 'skd_config') {
        replicator.onR3ConfigUpdate()
      } else if (key === 'access_point') {
        replicator.onAccessPointUpdate()
      }
    }
  } catch (err) {
    log.error(`Unexpected error while backup import: ${err.message}`)
  } finally {
    replicator.unsetIgnoreMode()
  }
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router
