const router = require('express').Router()
const path = require('path')
const DataTypes = require(path.join(__dirname, '../../nosql/data-types'))
const intel = require('intel')
const config = require('config')
const mqtt = require('mqtt')
const multer = require('multer')
const StaffBioModel = require('../../nosql/staff-bio')
const dbManager = require(path.join(__dirname, '../../util/redis-manager'))
const Notifier = require(path.join(__dirname, '../../util/notifier'))
const replicator = require(path.join(__dirname, '../../util/replicator'))
const LuaLoader = require(path.join(__dirname, '../../util/lua-loader'))
const StaffModel = require(path.join(__dirname, '../../nosql/staff'))
const VisitorModel = require(path.join(__dirname, '../../nosql/visitor'))
const ImageModel = require(path.join(__dirname, '../../nosql/image'))
const RedisBackupRestore = require('../../util/redis-backup-restore')
const fs = require('fs')

const storage = multer.diskStorage({
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  },
});

const fileFilter = function (req, file, cb) {
  if (file.mimetype === 'application/json') {
    cb(null, true); // Разрешить загрузку файла
  } else {
    cb(null, false); // Запретить загрузку файла
    cb(new Error('Only JSON files are allowed'));
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 1024 * 1024 * 250, // 250MB
    fieldSize: 1024 * 1024 * 250, // 250MB
  },
});


const MAX_OBJECTS_IN_PACK = config.sync_objects_in_one_send || 200
const MAX_IMAGES_IN_PACK = Math.round(MAX_OBJECTS_IN_PACK / 10)
const db = dbManager.createConnection(config.redis_main, intel.getLogger('REST.API.BACKUP'))

async function getImagesBackupData(currentPack = 0) {
  const sha = LuaLoader.getScriptSha('image/list.lua')
  if (!sha) {
    throw new Error('Images listing script not loaded')
  }

  const packData = {}
  const startObject = currentPack * MAX_IMAGES_IN_PACK
  const staffCount = await StaffModel.count()
  const visitorsCount = await VisitorModel.count()
  const blockSize = 500
  const blocks = Math.ceil((staffCount + visitorsCount) / blockSize)
  let currentObject = 0
  const modelIds = []

  for (let i = 0; i < blocks; ++i) {
    const ids = await new Promise((resolve, reject) => {
    db.evalsha(sha, 2, i * blockSize, blockSize, (err, res) => {
        if (err) {
          reject(new Error(`Error listing images: ${err.message}`))
        } else {
          resolve(res)
        }
      })
    })

    if (!modelIds.length) {
      if (currentObject + ids.length > startObject) {
        const start = startObject - currentObject
        const stop = ids.length - start - 1 < MAX_IMAGES_IN_PACK ? ids.length : start + MAX_IMAGES_IN_PACK
        modelIds.push(...ids.slice(start, stop))
        if (modelIds.length >= MAX_IMAGES_IN_PACK) {
          break
        }
      } else {
        currentObject += ids.length
      }
    } else {
      const stop = MAX_IMAGES_IN_PACK - modelIds.length
      modelIds.push(...ids.slice(0, stop < ids.length ? stop : ids.length))
      if (modelIds >= MAX_IMAGES_IN_PACK) {
        break
      }
    }
  }

  if (modelIds.length) {
    const models = await ImageModel.readList(modelIds)
    packData.images = []
    for (const model of models) {
      const rev_id = model.data_.rev_id
      const json = model.json()
      json.rev_id = rev_id
      packData.images.push(json)
    }
  }

  return packData
}

async function getBackupData(models, currentPack = 0) {
  const packData = {}
  let currentObject = 0
  let pushedObjects = 0
  const startObject = currentPack * MAX_OBJECTS_IN_PACK

  for (const currentModel of models) {
    const key = currentModel.TYPE
    if (key === 'images') {
      continue
    }

    packData[key] = []
    const modelIds = await currentModel.readAllIds()

    if (modelIds.length > 0) {
      const curLength = modelIds.length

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
        const models = await currentModel.readList(modelIds.slice(startIndex, startIndex + objectsLeft))
        for (const model of models) {
          const rev_id = model.data_.rev_id
          const json = model.json()
          json.rev_id = rev_id
          packData[key].push(json)
        }
        return packData
      }

      const models = await currentModel.readList(modelIds.slice(startIndex))
      for (const model of models) {
        const rev_id = model.data_.rev_id
        const json = model.json()
        json.rev_id = rev_id
        packData[key].push(json)
      }
      pushedObjects += canRead
      currentObject += canRead
    }

    if (packData[key].length === 0) {
      delete packData[key]
    }
  }

  return packData
}

async function calcluateImages() {
  const sha = LuaLoader.getScriptSha('image/list.lua')
  if (!sha) {
    throw new Error('Images listing script not loaded')
  }

  const staffCount = await StaffModel.count()
  const blockSize = 500
  const blocks = Math.ceil(staffCount / blockSize)

  let count = 0
  for (let i = 0; i < blocks; ++i) {
    const ids = await new Promise((resolve, reject) => {
      db.evalsha(sha, 2, i * blockSize, blockSize, (err, res) => {
        if (err) {
          reject(new Error(`Error listing images: ${err.message}`))
        } else {
          resolve(res)
        }
      })
    })

    count += ids.length
  }

  return count
}

/**
 * Calculate object to be synced
 * @return {Promise<number>} promise with objects count
 */
async function calculateBackupObjects(models) {
  let calcBio = false
  let count = await new Promise((resolve, reject) => {
    const multi = db.multi()
    for (const currentModel of models) {
      const key = currentModel.TYPE
      if (key === 'images' || key === 'r3' || key === 'osdp_lines_backup') {
        continue
      }

      if (key === 'audit' || key === 'access' || key === 'notification' | key === 'alerts') {
        multi.select(config.redis_journal.db)
        multi.zcount(key, '-inf', '+inf')
      } else if (key === 'devices') {
        multi.select(config.redis_config.db)
        multi.llen(currentModel.LIST_KEY)
      } else if (key === 'staff_bio') {
        calcBio = true
      } else {
        multi.select(config.redis_main.db)
        multi.llen(currentModel.LIST_KEY)
      }
    }

    multi.select(config.redis_main.db)
    multi.exec((err, res) => {
      if (err) {
        return reject(new Error(`Error calculating objects count: ${err}`))
      }
      resolve(res.reduce((acc, value) => {
        acc = acc === 'OK' ? 0 : acc
        return typeof value === 'number' ? acc + value : acc
      }))
    })
  })

  if (calcBio) {
    const bios = await StaffBioModel.readAllIds()
    count += bios.length
  }

  return count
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

/**
 * Get next backup data chunk
 */
router.get('/pack/:number', async (req, res) => {
  const models = []

  for (const category in req.query) {
    if (!req.query[category]) {
      continue
    }
    const tmp = DataTypes[category]
    if (tmp) {
      models.push(...tmp)
    }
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

/**
 * Get next images backup data chunk
 */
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
  try {
    const models = []
    const ret = {
      objects_count: 0,
      packs_count: 0,
      max_obejcts_in_pack: MAX_OBJECTS_IN_PACK,
      max_images_in_pack: MAX_IMAGES_IN_PACK
    }

    for (const category in req.query) {
      if (!req.query[category]) {
        continue
      }
      const tmp = DataTypes[category]
      if (req.query[category] && tmp) {
        models.push(...tmp)
      }
    }

    if (!models.length) {
      res.status(200).json(ret)
      return
    }

    const numObjects = (await calculateBackupObjects(models)) + (req.query && req.query.skd_config ? 3 : 0) // plus r3 integration and osdp lines backup (3 objects)
    const numImages = await calcluateImages()

    ret.objects_count = numObjects
    ret.packs_count = Math.ceil(numObjects / MAX_OBJECTS_IN_PACK),
      ret.images_packs_count = Math.ceil(numImages / MAX_IMAGES_IN_PACK)
    res.status(200).json(ret)
  } catch (err) {
    res.status(500).json({ success: false, message: err.message })
  }
})

/**
 * Fire backup event notification
 */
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

/**
 * Import next backup data chunk
 */
router.post('/pack', async (req, res) => {
  const log = intel.getLogger('REST.API.BACKUP.POST')

  log.info('Importing next data chunk')

  const query = req.query
  let importClasses = {}
  for (const category in query) {
    if (category === 'replace' || !query[category]) {
      continue
    }
    importClasses = { ...importClasses, ...DataTypes.MODELS_BY_CATEGORY(category) }
  }

  const jsonContent = req.body
  replicator.setIgnoreMode()

  try {
    for (const key in jsonContent) {
      if (!(key in importClasses)) {
        continue
      }

      const isEvent = key === 'audit' || key === 'access' || key === 'notification' || key === 'alerts'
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
            await CurrentClass.create(Object.assign({}, params))
          } else {
            const model = new CurrentClass(Object.assign({}, params))
            await model.create(true)
            if (model.setRevision && 'rev_id' in params) {
              await model.setRevision(params.rev_id)
            }
          }
        } catch (err) {
          if (query.replace && !isEvent) {
            try {
              const model = new CurrentClass(Object.assign({}, params))
              await model.update(Object.assign({}, params), true)
              if (model.setRevision && 'rev_id' in params) {
                await model.setRevision(params.rev_id)
              }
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

/**
 * Dump redis as json
 */
router.get('/redis-dump', async (req, res) => {
  const log = intel.getLogger('REST.API.REDIS_DUMP.GET')
  const redisBackup = new RedisBackupRestore(db)
  try {
    await redisBackup.backup(res)
  } catch (error) {
    log.error(error)
    res.status(500).send('An error occurred while creating the Redis backup.')
  }
})

/**
 * Restore redis from json
 */
router.post('/redis-restore', upload.single('backup'), async (req, res) => {
  const log = intel.getLogger('REST.API.REDIS_RESTORE.POST')
  const redisBackup = new RedisBackupRestore(db)
  try {
    // Проверка, существует ли файл
    if (!req.file || req.file.fieldname !== 'backup') {
      res.status(400).send({ success: false, message: 'Backup file is missing.' });
      return;
    }

    // Создание потока из файла на диске
    const fileStream = fs.createReadStream(req.file.path);

    // Восстановление данных из потока файла
    await redisBackup.restore(fileStream);

    // Удаление файла после восстановления данных
    fs.unlink(req.file.path, (err) => {
      if (err) {
        log.error(`Failed to delete file: ${err}`);
      }
    });

    res.status(200).send({ success: true, message: 'OK' });
  } catch (err) {
    log.error(err);
    res.status(500).send({ success: false, message: `${err}` });
  }
});


module.exports = router
