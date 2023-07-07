const redis = require('redis')
const config = require('config')
const intel = require('intel')
const path = require('path')
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const log = intel.getLogger('REST.MODEL.SKD_MODULE')
const db = redis.createClient(config.redis_main)
const FlowManager = require('../util/node-red-flow-manager')

db.on('error', err => { log.error(`Redis error: ${err}`) })

// Sanely close redis connections
process.on('SkdClose', () => {
  db.quit()
})
class SDKModule {
  constructor(data) {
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
      const sha = LuaLoader.getScriptSha('skd_modules/create.lua');
      if (sha) {
        db.evalsha(sha, 1, `${this.access_point_type}:${this.id}`, JSON.stringify(this.data_), (err, res) => {
          if (err) {
            reject(new Error(`Error creating SDK module ${this.id}: ${err}`));
            return;
          }
          if (res === 'ok') {
            log.info(`SDK module ${this.id} created successfully`);
            // здесь вызываем метод создания потока
            FlowManager.createAndLinkFlow(this.name, this.access_point_type, this.id, this.flow)
              .then(resolve)
              .catch(error => reject(new Error(`Error creating flow for SDK module ${this.id}: ${error}`)));
          } else {
            reject(new Error(`SDK module ${this.id} already exists`));
          }
        });
      } else {
        reject(new Error(`'skd_modules/create.lua' sha1 was not found`));
      }
    });
  }

  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('skd_modules/delete.lua');
      if (sha) {
        db.evalsha(sha, 1, `${this.access_point_type}:${this.id}`, (err, res) => {
          if (err) {
            reject(new Error(`Error deleting SDK module ${this.id}: ${err}`));
            return;
          }
          if (res === 'ok') {
            log.info(`SDK module ${this.id} deleted successfully`);
            // здесь вызываем метод удаления потока
            FlowManager.deleteFlow(this.id)
              .then(resolve)
              .catch(error => reject(new Error(`Error deleting flow for SDK module ${this.id}: ${error}`)));
          } else {
            reject(new Error(`SDK module ${this.id} does not exist`));
          }
        });
      } else {
        reject(new Error(`'skd_modules/delete.lua' sha1 was not found`));
      }
    });
  }

  static findById(access_point_type, id) {
    return new Promise((resolve, reject) => {
      const moduleKey = `sdk_modules:${access_point_type}:${id}`;
      db.hgetall(moduleKey, (err, obj) => {
        if (err) {
          reject(new Error(`Error retrieving SDK module ${moduleKey}: ${err}`));
          return;
        }

        if (obj === null) {
          resolve(null);
          return;
        }

        const module = new SDKModule(obj);
        resolve(module);
      });
    });
  }

  static readAllIds() {
    return new Promise((resolve, reject) => {
      db.lrange('sdk_modules_list_all', 0, -1, (err, keys) => {
        if (err) {
          reject(err);
          return;
        }
        // Мы получаем полные ключи в формате 'sdk_modules:{access_point_type}:{id}', поэтому возвращаем только ID
        resolve(keys.map(key => key.split(':')[2]));
      });
    });
  }

  static count() {
    return new Promise((resolve, reject) => {
      db.llen('sdk_modules_list_all', (err, count) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(count);
      });
    });
  }

  static readAll() {
    return SDKModule.readAllIds().then((keys) => {
      return Promise.all(keys.map(id => SDKModule.findById(null, id))) // null, потому что findById уже получит тип точки доступа из ключа
    });
  }

  static getModulesByAccessPointType(type) {
    return new Promise((resolve, reject) => {
      db.lrange(`sdk_modules_list:${type}`, 0, -1, (err, keys) => {
        if (err) {
          reject(err);
          return;
        }
        Promise.all(keys.map(key => SDKModule.findById(null, key.split(':')[2]))) // null, потому что findById уже получит тип точки доступа из ключа
          .then(modules => resolve(modules))
          .catch(err => reject(err));
      });
    });
  }
}

module.exports = SDKModule;
