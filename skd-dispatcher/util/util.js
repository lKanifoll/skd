/**
 * Redis utility module
 * @module nosql/util
 */

const log = require('intel').getLogger('REST.API.MODEL.UTIL')
/**
 * @class Util represents redis utilities
 */
class Util {
  /**
   * Util.scan callback called on completeon or error
   * @see module:nosql/util~Util.scan
   * @callback module:nosql/util~Util.scan#scanCallback
   * @param {Object} error - error object or null
   * @param {string[]} result - results of redis scan command
   */

  /**
   * Scan redis database with match pattern
   * @param  {object}   db      - redis db instance
   * @param  {string}   cursor  - cursor to search from
   * @param  {string}   pattern - match pattern
   * @param  {array}   out      - output array of found instances
   * @param  {module:nosql/util~Util#scanCallback} callback - called on completeon or error
   */
  static scan(db, cursor, pattern, out, callback) {
    db.scan(cursor, 'match', pattern, 'count', 100, (err, result) => {
      if (err) {
        callback(err, null)
      } else {
        result[1].forEach(data => { out.push(data) })
        cursor = result[0]
        if(cursor === '0') {
          callback(null, out)
        } else {
          Util.scan(db, cursor, pattern, out, callback)
        }
      }
    })
  }

  /**
   * Scan and read models instances from db
   * @param  {object} db              - redis handler
   * @param  {string} namespace       - namespace to scan in
   * @param  {function} Model         - model class prototype
   * @param  {string} [name='object'] - model instance name for error message
   * @return {Promise<Model[]>}                 promise with array of models instances or error
   */
  static async scanModels(db, namespace, Model, name) {
    const found = await new Promise((resolve, reject) => {
      const found = []
      const match = `${namespace}*`
      log.verbose(`Scanning ${name}...`)
      Util.scan(db, '0', match, found, err => {
        if (err) {
          reject(new Error(`Error scanning db with '${match}': ${err}`))
        } else {
          log.verbose(`Scanning ${name} completed!`)
          resolve(found)
        }
      })
    })

    return Util.readModels(db, found, Model, name)
  }

  /**
   * Get models count
   * @param  {object} db   - redis client
   * @param  {string} list - model ids list name
   * @return {Promise<number>}      promise with models count
   */
  static countModels(db, list) {
    return new Promise((resolve, reject) => {
      db.llen(list, (err, result) => {
        if (err) { return reject(new Error(`Error getting list "${list}" length: ${err}`)) }
        resolve(result)
      })
    })
  }

  /**
   * Get all ids from list and read models from db
   * @param  {Object}  db                 - redis client
   * @param  {string}  list               - ids list name
   * @param  {string}  namespace          - model data namespace
   * @param  {function}  Model            - model constructor
   * @param  {string}  [name='object']    - model instance name for error message
   * @return {Promise<Model[]>}           promise with array of models instances
   */
  static async listModels(db, list, namespace, Model, name) {
    const keys = await new Promise((resolve, reject) => {
      db.lrange(list, 0, -1, (err, results) => {
        if (err) { return reject(new Error(`Error getting ${name} list: ${err}`)) }
        results.forEach((res, idx) => {
          results[idx] = `${namespace}${res}`
        })
        resolve(results)
      })
    })

    return await Util.readModels(db, keys, Model, name)
  }

  /**
   * Get all ids from list in specified page range and read models from db
   * @param  {Object}  db        - redis client handler
   * @param  {number}  id        - page id
   * @param  {number}  size      - page size
   * @param  {string}  list      - ids list name
   * @param  {string}  namespace          - model data namespace
   * @param  {function}  Model            - model constructor
   * @param  {string}  [name='object']    - model instance name for error message
   * @return {Promise<Model[]>}           promise with array of models instances
   */
  static async readModelsPage(db, id, size, list, namespace, Model, name) {
    const keys = await new Promise((resolve, reject) => {
      const start = (id - 1)*size
      const end = id*size - 1
      db.lrange(list, start, end, (err, results) => {
        if (err) { return reject(new Error(`Error getting ${name} page: ${err}`)) }
        results.forEach((res, idx) => {
          results[idx] = `${namespace}${res}`
        })
        resolve(results)
      })
    })

    return await Util.readModels(db, keys, Model, name)
  }

  /**
   * Read multiple models instances from db
   * @param  {object} db               - redis database handler
   * @param  {string[]} keys           - array of instances keys
   * @param  {function} Model          - model class prototype
   * @param  {string} [name='object']  - model instance name for error message
   * @return {Promise<Model[]>}        promise with array of model instances or error
   */
  static async readModels(db, keys, Model, name) {
    const promises = keys.map(key => {
      return Util.readModel(db, key, Model, name)
    })
    const instances = await Promise.all(promises)

    return instances.filter(instance => instance !== null)
  }

  /**
   * Read model instance from db
   * @param  {object} db               - redis database handler
   * @param  {string} key              - model instance key
   * @param  {function} Model          - model class prototype
   * @param  {string} [name='object']  - model instance name for error message
   * @return {Promise<Model>}          promise with model instance or null or error
   */
  static readModel(db, key, Model, name) {
    if (!name) { name = 'object' }
    return new Promise((resolve, reject) => {
      db.hgetall(key, (err, result) => {
        if (err) {
          reject(new Error(`Error getting ${name} ${key} from db: ${err}`))
        } else {
          if (result && typeof result === 'object') {
            // resolve(new Model(result))
            resolve(result)
          } else {
            resolve(null)
          }
        }
      })
    })
  }

  /**
   * Exists model from db
   * @param  {object} db               - redis database handler
   * @param  {string} key              - model instance key
   * @param  {function} Model          - model class prototype
   * @param  {string} [name='object']  - model instance name for error message
   * @return {Promise<boolean>}          promise with model instance or null or error
   */
  static exists(db, key, Model, name) {
    if (!name) { name = 'object' }
    return new Promise((resolve, reject) => {
      db.exists(key, (err, result) => {
        if (err) {
          reject(new Error(`Error getting ${name} ${key} from db: ${err}`))
        } else {
          resolve(!!result)
        }
      })
    })
  }

  /**
   * Read model instance from db
   * @param  {object} db               - redis database handler
   * @param  {string} foreignNamespace - model instance key
   * @param  {object} foreignKeys       - model instance key
   * @param  {function} Model          - model class prototype
   * @param  {string} [name='object']  - model instance name for error message
   * @param  {object} dbNamespace      - redis common database handler
   * @return {Promise<Model[]>}          promise with model instance or null or error
   */
  static async readModelsByForeignKeys(db, foreignNamespace, foreignKeys, Model, name, dbNamespace) {
    if (!name) { name = 'object' }

    const params = []
    for (const key in foreignKeys) {
      params.push(foreignKeys[key])
    }

    let uuidsArray
    await new Promise((resolve, reject) => {
      db.lrange(`${foreignNamespace}${params.join(':')}`, 0, -1, (err, res) => {
        if (err) { reject(new Error(`Error reading temporary access points from db: ${err}`)) }
        else { uuidsArray = res || []; resolve() }
      })
    })

    for (let i=0; i < uuidsArray.length; i++) {
      uuidsArray[i] = `${dbNamespace}${uuidsArray[i]}`;
    }

    return Util.readModels(db, uuidsArray, Model, name);
  }

  /**
   * Get elements from zset in range by score.
   * If limit exceeded, returns last limit elements
   * @param  {object} db           - redis db client
   * @param  {string} zset         - zset key
   * @param  {number|string} start - lower boundary
   * @param  {number|string} stop  - upper boundary
   * @param  {number} [limit]      - returned ids limit
   * @param  {string} name         - collection name for logging
   * @return {Promise<string[]>}       promise with array of elements with score in specified range
   */
  static zscore(db, zset, start, stop, limit, name) {
    if (!name) { name = 'zset' }
    if (!limit) { limit = 500 }
    return new Promise((resolve, reject) => {
      db.zrevrangebyscore(zset, stop, start, 'LIMIT', 0, limit, (err, results) => {
        if (err) { reject(new Error(`Error zrangebyscore ${name} from db: ${err}`)) }
        else { resolve(results) }
      })
    })
  }

  /**
   * Get elements from zset in range by score.
   * If limit exceeded, returns last limit elements
   * @param  {object} db           - redis db client
   * @param  {string} zset         - zset key
   * @param  {number|string} start - lower boundary
   * @param  {number|string} stop  - upper boundary
   * @param  {string} name         - collection name for logging
   * @return {Promise<number>}       promise with elements count with score in specified range
   */
  static zcount(db, zset, start, stop, name) {
    return new Promise((resolve, reject) => {
      db.zcount(zset, start, stop, (err, res) => {
        if (err) { reject(new Error(`Error zcount ${name} from db: ${err}`)) }
        else { resolve(res) }
      })
    })
  }

  /**
   * List all elements from zset
   * @param  {object} db   - redis db client
   * @param  {string} zset - zset key
   * @param  {string} name - collection name for logging
   * @return {Promise<string[]>}      promise with array of elements
   */
  static zlist(db, zset, name) {
    name = name || 'zset'
    return new Promise((resolve, reject) => {
      db.zrange(zset, 0, -1, (err, results) => {
        if (err) { reject(new Error(`Error listing ${name} zset ${zset}: ${err}`)) }
        else { resolve(results) }
      })
    })
  }

  /**
   * Get models by Util.zscore results
   * If limit exceeded, returns last limit models
   * @param  {object} db         - redis db client
   * @param  {string} namespace  - namespace to read models
   * @param  {string} zset       - zset key
   * @param  {number} start      - lower boundary
   * @param  {number} stop       - upper boundary
   * @param  {number} [limit]    - returned models limit
   * @param  {function} Model    - model class prototype
   * @param  {string} name       - collection name for logging
   * @return {Promise<Model[]>}           array of found model instances
   */
  static async readZscoreModels(db, namespace, zset, start, stop, limit, Model, name) {
    const items = await Util.zscore(db, zset, start, stop, limit, name)

    const promises = items.map(item => Util.readModel(db, `${namespace}${item}`, Model, name))
    const instances = await Promise.all(promises)

    return instances.filter(instance => instance !== null)
  }

  /**
   * Read model ids list
   * @param  {object}  db   - redis db connection
   * @param  {string}  name - list name
   * @return {Promise<string[]>}      promise models ids array
   */
  static async readModelList(db, name) {
    return new Promise((resolve, reject) => {
      db.lrange(name, 0, -1, (err, res) => {
        if (err) { return reject(new Error(`Error reading list "${name}": ${err}`)) }
        resolve(res)
      })
    })
  }

  /**
   * Test two arrays on equality
   * @param  {array}  arr1 - first array
   * @param  {array}  arr2 - second array
   * @returns {Boolean}        equal or not
   */
  static checkArraysEqual(arr1, arr2) {
    if (arr1.length !== arr2.length) {
      return false
    }

    for (let i = 0; i < arr1.length; ++i) {
      if (arr1[i] !== arr2[i]) {
        return false
      }
    }

    return true
  }

}

module.exports = Util
