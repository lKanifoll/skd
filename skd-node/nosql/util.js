/**
 * Redis utility module
 * @module nosql/util
 */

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
    db.scan(cursor, 'match', pattern, (err, result) => {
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
  static scanModels(db, namespace, Model, name) {
    return new Promise((resolve, reject) => {
      const found = []
      const match = `${namespace}*`
      Util.scan(db, '0', match, found, err => {
        if (err) {
          reject(new Error(`Error scanning db with '${match}': ${err}`))
        } else {
          resolve(found)
        }
      })
    }).then(found => {
      return Util.readModels(db, found, Model, name)
    })
  }

  /**
   * Read nultiple models instances from db
   * @param  {object} db               - redis database handler
   * @param  {string[]} keys           - array of instances keys
   * @param  {function} Model          - model class prototype
   * @param  {string} [name='object']  - model instance name for error message
   * @return {Promise<Model[]>}        promise with array of model instances or error
   */
  static readModels(db, keys, Model, name) {
    const promises = []
    keys.forEach(key => {
      promises.push(Util.readModel(db, key, Model, name))
    })
    return Promise.all(promises)
      .then(instances => {
        // Filter dangling instances if any
        return instances.filter(instance => { return instance !== null })
      })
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
            resolve(new Model(result))
          } else {
            resolve(null)
          }
        }
      })
    })
  }

  static zscore(db, zset, start, stop, name) {
    if (!name) { name = 'zset' }
    return new Promise((resolve, reject) => {
      db.zrangebyscore(zset, start, stop, (err, results) => {
        if (err) { reject(new Error(`Error zrangebyscore ${name} from db: ${err}`)) }
        else {
          resolve(results)
        }
      })
    })
  }

  static readZscoreModels(db, namespace, zset, start, stop, Model, name) {
    return zscore(db, zset, start, stop, name)
      .then(items => {
        const promises = items.map(item => {
          return readModel(db, `${namespace}${item}`, Model, name)
        })

        return Promise.all(promises)
      })
      .then(instances => {
        return instances.filter(instance => { return instance !== null })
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
