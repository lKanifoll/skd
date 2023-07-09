const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const log = intel.getLogger('REST.MODEL.SKD_MODULE')
const db = redis.createClient(config.redis_main)
const FlowManager = require('../util/node-red-flow-manager')
const BasicModelImpl = require("./basic-model-impl")
db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connections
process.on('SkdClose', () => {
  db.quit()
})
class SKDModule extends BasicModelImpl {

  static get DB() { return db }
  static get TYPE() { return 'skd_module' }

  static get LIST_KEY() { return 'skd_modules_list_all' }

  static get LOGGER_NAME() { return 'SKD_MODULES' }

  static get MODEL_DESCRIPTION() { return 'skd_module' }

  static get DB_NAMESPACE() { return 'skd_module:' }

  static get CREATE_SCRIPT() { return 'skd_modules/create.lua' }

  static get DELETE_SCRIPT() { return 'skd_modules/delete.lua' }

  static readAll() {
    return new Promise((resolve, reject) => {
      db.lrange(SKDModule.LIST_KEY, 0, -1, (err, ids) => {
        if (err) {
          reject(err);
          return;
        }
        Promise.all(ids.map(id => {
          return new Promise((resolve, reject) => {
            const key = `${SKDModule.DB_NAMESPACE}${id}`
            db.hgetall(key, (err, result) => {
              if (err) {
                reject(err);
              } else {
                if(result.access_point) {
                  result.access_point = JSON.parse(result.access_point);
                }
                if(result.flow) {
                  result.flow = JSON.parse(result.flow);
                }
                resolve(new SKDModule(result).json());
              }
            });
          });
        }))
          .then(modules => resolve(modules))
          .catch(err => reject(err));
      });
    });
  }

  static getModulesByAccessPointType(type) {
    return new Promise((resolve, reject) => {
      db.lrange(`sdk_modules_list:${type}`, 0, -1, (err, keys) => {
        if (err) {
          reject(err);
          return;
        }
        // use hgetall for each key instead of findById
        Promise.all(keys.map(key => {
          return new Promise((resolve, reject) => {
            db.hgetall(`sdk_modules:${key.split(':')[2]}`, (err, result) => {
              if (err) {
                reject(err);
              } else {
                // convert the result to a SKDModule and resolve the promise
                resolve(new SKDModule(result));
              }
            });
          });
        }))
          .then(modules => resolve(modules))
          .catch(err => reject(err));
      });
    });
  }

  constructor(data) {
    super(data)
    this.id = data.id;
    this.name = data.name;
    this.access_point_type = data.access_point_type;
    this.version = data.version;
    this.access_point = data.access_point;
    this.flow = data.flow;
    this.data_ = data;
  }

  create() {
    return new Promise((resolve, reject) => {
      this.exists().then(exists => {
        if (exists) {
          reject(new Error(`SDK module ${this.id} already exists`));
        } else {
          this.createRedisRecord()
            .then(() => FlowManager.createAndLinkFlow(this.name, this.access_point_type, this.id, this.flow))
            .then(resolve)
            .catch(error => {
              this.deleteRedisRecord().then(() => {
                reject(new Error(`Error creating flow for SDK module ${this.id}: ${error}. SDK module has been deleted.`));
              }).catch(delErr => {
                reject(new Error(`Error creating flow for SDK module ${this.id}: ${error}. Also, failed to delete SDK module: ${delErr}`));
              });
            });
        }
      }).catch(err => {
        reject(new Error(`Error checking existence of SDK module ${this.id}: ${err}`));
      });
    });
  }


  delete() {
    return new Promise((resolve, reject) => {
      this.deleteRedisRecord()
        .then(() => FlowManager.deleteFlow(this.id))
        .then(resolve)
        .catch(error => reject(new Error(`Error deleting flow for SDK module ${this.id}: ${error}`)));
    });
  }

  createRedisRecord() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha(SKDModule.CREATE_SCRIPT);
      if (!sha) {
        reject(new Error(`'${SKDModule.CREATE_SCRIPT}' sha1 was not found`));
        return;
      }
      const copiedData = { ...this.data_ };
      copiedData.access_point = JSON.stringify(copiedData.access_point);
      copiedData.flow = JSON.stringify(copiedData.flow);
      db.evalsha(sha, 2, this.access_point_type, this.id, JSON.stringify(copiedData), (err, res) => {
        if (err) {
          reject(new Error(`Error creating SDK module ${this.id}: ${err}`));
          return;
        }
        if (res === 'ok') {
          log.info(`SDK module ${this.id} created successfully`);
          resolve();
        } else {
          reject(new Error(`SDK module ${this.id} already exists`));
        }
      });
    });
  }

  deleteRedisRecord() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('skd_modules/delete.lua');
      if (sha) {
        db.evalsha(sha, 2, this.access_point_type, this.id, (err, res) => {
          if (err) {
            reject(new Error(`Error deleting SDK module ${this.id}: ${err}`));
            return;
          }
          if (res === 'ok') {
            log.info(`SDK module ${this.id} deleted successfully`);
            resolve();
          } else {
            reject(new Error(`SDK module ${this.id} does not exist`));
          }
        });
      } else {
        reject(new Error(`'skd_modules/delete.lua' sha1 was not found`));
      }
    });
  }

  exists() {
    return new Promise((resolve, reject) => {
      db.exists(`${SKDModule.DB_NAMESPACE}${this.id}`, (err, reply) => {
        if (err) {
          reject(err);
        } else {
          resolve(reply === 1);  // Вернет true, если модуль существует, и false, если нет.
        }
      });
    });
  }


}

module.exports = SKDModule;
