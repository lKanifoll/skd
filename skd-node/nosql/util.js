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
   * @callback module:nosql/util~Util#scanCallback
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

}

module.exports = Util
