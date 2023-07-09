const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const log = intel.getLogger('REST.MODEL.SKD_MODULE')
const db = redis.createClient(config.redis_main)
const FlowManager = require('../util/node-red-flow-manager')
const BasicModelImpl = require("./basic-model-impl")
const replicator = require('../util/replicator')
db.on('error', err => { log.error(`Ошибка Redis: ${err}`) })

// Корректное закрытие соединений с Redis
process.on('SkdClose', () => {
  db.quit()
})
/**
 * Класс SKDModule расширяет BasicModelImpl и предоставляет методы для взаимодействия с модулем SKDModule в базе данных.
 * @extends BasicModelImpl
 */
class SKDModule extends BasicModelImpl {
  /**
   * Геттер для клиента Redis.
   * @returns {Object} - Экземпляр клиента Redis.
   */
  static get DB() { return db }
  /**
   * Геттер для типа модели.
   * @returns {string} - Тип модели.
   */
  static get TYPE() { return 'skd_module' }

  static get LIST_KEY() { return 'skd_modules_list_all' }

  static get LOGGER_NAME() { return 'SKD_MODULES' }

  static get MODEL_DESCRIPTION() { return 'skd_module' }

  static get DB_NAMESPACE() { return 'skd_module:' }

  static get CREATE_SCRIPT() { return 'skd_modules/create.lua' }

  static get DELETE_SCRIPT() { return 'skd_modules/delete.lua' }
  /**
   * Метод для чтения всех модулей SKD из базы данных Redis.
   * @returns {Promise<Array>} - Промис, который разрешается в массив модулей SKD.
   */
  static readAll() {
    return new Promise((resolve, reject) => {
      db.lrange(SKDModule.LIST_KEY, 0, -1, (err, ids) => {
        if (err) {
          reject(err)
          return
        }
        Promise.all(ids.map(id => {
          return new Promise((resolve, reject) => {
            const key = `${SKDModule.DB_NAMESPACE}${id}`
            db.hgetall(key, (err, result) => {
              if (err) {
                reject(err)
              } else {
                if(result.access_point) {
                  result.access_point = JSON.parse(result.access_point)
                }
                if(result.flow) {
                  result.flow = JSON.parse(result.flow)
                }
                resolve(new SKDModule(result).json())
              }
            })
          })
        }))
          .then(modules => resolve(modules))
          .catch(err => reject(err))
      })
    })
  }
  /**
   * Метод для получения модулей по типу точки доступа.
   * @param {string} type - Тип точки доступа для фильтрации модулей.
   * @returns {Promise<Array>} - Промис, который разрешается в массив модулей SKD.
   */
  static getModulesByAccessPointType(type) {
    return new Promise((resolve, reject) => {
      db.lrange(`sdk_modules_list:${type}`, 0, -1, (err, keys) => {
        if (err) {
          reject(err)
          return
        }
        // использование hgetall для каждого ключа вместо findById
        Promise.all(keys.map(key => {
          return new Promise((resolve, reject) => {
            db.hgetall(`sdk_modules:${key.split(':')[2]}`, (err, result) => {
              if (err) {
                reject(err)
              } else {
                // преобразование результата в объект SKDModule и разрешение промиса
                resolve(new SKDModule(result))
              }
            })
          })
        }))
          .then(modules => resolve(modules))
          .catch(err => reject(err))
      })
    })
  }

  /**
   * Метод для проверки и обновления потоков в Node-RED.
   * @returns {Promise} - Промис, который разрешается при завершении операции.
   */
  /**
   * Метод для проверки и обновления потоков в Node-RED.
   * @returns {Promise} - Промис, который разрешается при завершении операции.
   */
  static checkAndUpdateFlows() {
    return new Promise((resolve, reject) => {
      // Получаем все ID модулей из Redis
      db.lrange('skd_modules_list_all', 0, -1, async (err, redisIds) => {
        if (err) {
          reject(err)
          return
        }

        try {
          // Для каждого ID в Redis
          for (const id of redisIds) {
            // Проверяем, существует ли поток в Node-RED
            const flowExists = await FlowManager.exists(id)
            if (!flowExists) {
              const key = `skd_modules:${id}`
              db.hgetall(key, async (err, result) => {
                if (err) {
                  throw err
                } else {
                  if (result.access_point) {
                    result.access_point = JSON.parse(result.access_point)
                  }
                  if (result.flow) {
                    result.flow = JSON.parse(result.flow)
                  }
                  // Создаем новый поток в Node-RED
                  await FlowManager.createAndLinkFlow(result.name, result.access_point_type, result.id, result.flow)
                }
              })
            }
          }

          // Получаем все потоки из Node-RED
          const nodeRedIds = await FlowManager.getAllFlows()
          // Для каждого потока в Node-RED
          for (const id of nodeRedIds) {
            // Если поток отсутствует в Redis, удаляем его
            if (!redisIds.includes(id)) {
              await FlowManager.deleteFlow(id)
            }
          }

          resolve()
        } catch (error) {
          reject(error)
        }
      })
    })
  }



  /**
   * Конструктор для создания нового экземпляра класса SKDModule.
   * @param {Object} data - Данные для инициализации модуля SKD.
   */
  constructor(data) {
    super(data)
    this.id = data.id
    this.name = data.name
    this.access_point_type = data.access_point_type
    this.version = data.version
    this.access_point = data.access_point
    this.flow = data.flow
    this.data_ = data
  }
  /**
   * Метод для создания нового модуля SKD в базе данных Redis.
   * @returns {Promise} - Промис, который разрешается при создании модуля.
   */
  create() {
    return new Promise((resolve, reject) => {
      this.exists().then(exists => {
        if (exists) {
          reject(new Error(`Модуль SDK ${this.id} уже существует`))
        } else {
          this.createRedisRecord()
            .then(() => {
              return FlowManager.createAndLinkFlow(this.name, this.access_point_type, this.id, this.flow);
            })
            .then(() => {
              // Данные для репликации
              const copiedData = { ...this.data_ }
              copiedData.access_point = JSON.stringify(copiedData.access_point)
              copiedData.flow = JSON.stringify(copiedData.flow)
              // Вызываем репликацию
              return replicator.replicate(this.constructor.CREATE_SCRIPT, [this.access_point_type, this.id], [JSON.stringify(copiedData)])
                .catch(err => this.constructor.log.error(`Ошибка репликации ${this.id} с помощью '${this.constructor.CREATE_SCRIPT}': ${err.message}`));
            })
            .then(resolve)
            .catch(error => {
              this.deleteRedisRecord().then(() => {
                reject(new Error(`Ошибка создания потока для модуля SDK ${this.id}: ${error}. Модуль SDK был удален.`))
              }).catch(delErr => {
                reject(new Error(`Ошибка создания потока для модуля SDK ${this.id}: ${error}. Также не удалось удалить модуль SDK: ${delErr}`))
              })
            })
        }
      }).catch(err => {
        reject(new Error(`Ошибка проверки существования модуля SDK ${this.id}: ${err}`))
      })
    })
  }

  /**
   * Метод для удаления модуля SKD из базы данных Redis.
   * @returns {Promise} - Промис, который разрешается при удалении модуля.
   */
  delete() {
    return new Promise((resolve, reject) => {
      this.deleteRedisRecord()
        .then(() => {
          return FlowManager.deleteFlow(this.id);
        })
        .then(() => {
          // Вызываем репликацию
          return replicator.replicate(this.constructor.DELETE_SCRIPT, [this.access_point_type, this.id], [])
            .catch(err => this.constructor.log.error(`Ошибка репликации удаления ${this.id} с помощью '${this.constructor.DELETE_SCRIPT}': ${err.message}`));
        })
        .then(resolve)
        .catch(error => reject(new Error(`Ошибка удаления потока для модуля SDK ${this.id}: ${error}`)))
    })
  }
  /**
   * Метод для создания новой записи в базе данных Redis.
   * @returns {Promise} - Промис, который разрешается при создании записи.
   */
  createRedisRecord() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(SKDModule.CREATE_SCRIPT)
      if (!sha) {
        reject(new Error(`SHA-1-хэш '${SKDModule.CREATE_SCRIPT}' не найден`))
        return
      }
      const copiedData = { ...this.data_ }
      copiedData.access_point = JSON.stringify(copiedData.access_point)
      copiedData.flow = JSON.stringify(copiedData.flow)
      db.evalsha(sha, 2, this.access_point_type, this.id, JSON.stringify(copiedData), (err, res) => {
        if (err) {
          reject(new Error(`Ошибка создания модуля SDK ${this.id}: ${err}`))
          return
        }
        if (res === 'ok') {
          log.info(`Модуль SDK ${this.id} успешно создан`)
          resolve()
        } else {
          reject(new Error(`Модуль SDK ${this.id} уже существует`))
        }
      })
    })
  }
  /**
   * Метод для удаления записи из базы данных Redis.
   * @returns {Promise} - Промис, который разрешается при удалении записи.
   */
  deleteRedisRecord() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('skd_modules/delete.lua')
      if (sha) {
        db.evalsha(sha, 2, this.access_point_type, this.id, (err, res) => {
          if (err) {
            reject(new Error(`Ошибка удаления модуля SDK ${this.id}: ${err}`))
            return
          }
          if (res === 'ok') {
            log.info(`Модуль SDK ${this.id} успешно удален`)
            resolve()
          } else {
            reject(new Error(`Модуль SDK ${this.id} не существует`))
          }
        })
      } else {
        reject(new Error(`SHA-1-хэш 'skd_modules/delete.lua' не найден`))
      }
    })
  }
  /**
   * Метод для проверки существования модуля SKD в базе данных Redis.
   * @returns {Promise<boolean>} - Промис, который разрешается в булево значение, указывающее, существует ли модуль.
   */
  exists() {
    return new Promise((resolve, reject) => {
      db.exists(`${SKDModule.DB_NAMESPACE}${this.id}`, (err, reply) => {
        if (err) {
          reject(err)
        } else {
          resolve(reply === 1)
        }
      })
    })
  }
}

module.exports = SKDModule;