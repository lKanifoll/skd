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
db.on('error', err => {
  log.error(`Redis error: ${err}`)
})

process.on('SkdClose', () => {
  db.quit()
})

class SKDModule extends BasicModelImpl {

  static get DB() {
    return db
  }

  static get TYPE() {
    return 'skd_module'
  }

  static get LIST_KEY() {
    return 'skd_modules_list_all'
  }

  static get LOGGER_NAME() {
    return 'SKD_MODULES'
  }

  static get MODEL_DESCRIPTION() {
    return 'skd_module'
  }

  static get DB_NAMESPACE() {
    return 'skd_module:'
  }

  static get CREATE_SCRIPT() {
    return 'skd_modules/create.lua'
  }

  static get DELETE_SCRIPT() {
    return 'skd_modules/delete.lua'
  }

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
                if (result.access_point) {
                  result.access_point = JSON.parse(result.access_point)
                }
                if (result.flow) {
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

  static getModulesByAccessPointType(type) {
    return new Promise((resolve, reject) => {
      db.lrange(`skd_modules_list:${type}`, 0, -1, (err, keys) => {
        if (err) {
          reject(err)
          return
        }
        Promise.all(keys.map(key => {
          return new Promise((resolve, reject) => {
            db.hgetall(`skd_modules:${key.split(':')[2]}`, (err, result) => {
              if (err) {
                reject(err)
              } else {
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

  static checkAndUpdateFlows() {
    return new Promise((resolve, reject) => {
      db.lrange('skd_modules_list_all', 0, -1, async (err, redisIds) => {
        if (err) {
          reject(err)
          return
        }

        try {
          for (const id of redisIds) {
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

                  await FlowManager.createAndLinkFlow(result.name, result.access_point_type, result.id, result.flow)
                }
              })
            }
          }

          const nodeRedIds = await FlowManager.getAllFlows()

          for (const id of nodeRedIds) {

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

  create() {
    return new Promise((resolve, reject) => {
      this.exists().then(exists => {
        if (exists) {
          reject(new Error(`SKD module ${this.id} already exists`))
        } else {
          this.createRedisRecord()
            .then(() => {
              return FlowManager.createAndLinkFlow(this.name, this.access_point_type, this.id, this.flow)
            })
            .then(() => {

              const copiedData = { ...this.data_ }
              copiedData.access_point = JSON.stringify(copiedData.access_point)
              copiedData.flow = JSON.stringify(copiedData.flow)

              return replicator.replicate(this.constructor.CREATE_SCRIPT, [this.access_point_type, this.id], [JSON.stringify(copiedData)])
                .catch(err => this.constructor.log.error(`Replication error for ${this.id} using '${this.constructor.CREATE_SCRIPT}': ${err.message}`))
            })
            .then(resolve)
            .catch(error => {
              this.deleteRedisRecord().then(() => {
                reject(new Error(`Error creating flow for SKD module ${this.id}: ${error}. SKD module has been deleted.`))
              }).catch(delErr => {
                reject(new Error(`Error creating flow for SKD module ${this.id}: ${error}. Failed to delete SKD module as well: ${delErr}`))
              })
            })
        }
      }).catch(err => {
        reject(new Error(`Error checking existence of SKD module ${this.id}: ${err}`))
      })
    })
  }

  delete() {
    return new Promise((resolve, reject) => {
      this.deleteRedisRecord()
        .then(() => {
          return FlowManager.deleteFlow(this.id)
        })
        .then(() => {

          return replicator.replicate(this.constructor.DELETE_SCRIPT, [this.access_point_type, this.id], [])
            .catch(err => this.constructor.log.error(`Replication error for deleting ${this.id} using '${this.constructor.DELETE_SCRIPT}': ${err.message}`))
        })
        .then(resolve)
        .catch(error => reject(new Error(`Error deleting flow for SKD module ${this.id}: ${error}`)))
    })
  }

  createRedisRecord() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(SKDModule.CREATE_SCRIPT)
      if (!sha) {
        reject(new Error(`SHA-1 hash '${SKDModule.CREATE_SCRIPT}' not found`))
        return
      }
      const copiedData = { ...this.data_ }
      copiedData.access_point = JSON.stringify(copiedData.access_point)
      copiedData.flow = JSON.stringify(copiedData.flow)
      db.evalsha(sha, 2, this.access_point_type, this.id, JSON.stringify(copiedData), (err, res) => {
        if (err) {
          reject(new Error(`Error creating SKD module ${this.id}: ${err}`))
          return
        }
        if (res === 'ok') {
          log.info(`SKD module ${this.id} created successfully`)
          resolve()
        } else {
          reject(new Error(`SKD module ${this.id} already exists`))
        }
      })
    })
  }

  deleteRedisRecord() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('skd_modules/delete.lua')
      if (sha) {
        db.evalsha(sha, 2, this.access_point_type, this.id, (err, res) => {
          if (err) {
            reject(new Error(`Error deleting SKD module ${this.id}: ${err}`))
            return
          }
          if (res === 'ok') {
            log.info(`SKD module ${this.id} deleted successfully`)
            resolve()
          } else {
            reject(new Error(`SKD module ${this.id} does not exist`))
          }
        })
      } else {
        reject(new Error(`SHA-1 hash 'skd_modules/delete.lua' not found`))
      }
    })
  }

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

module.exports = SKDModule