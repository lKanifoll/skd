/**
 * @class Util
 * Redis utilities
 */
class Util {

  /**
   * Scan db with pattern
   * @param  {object}   db       redis db instance
   * @param  {string}   cursor   cursor to search from
   * @param  {string}   pattern  match pattern
   * @param  {array}   out    output array of found instances
   * @param  {Function(err, result)} callback called on completeon or error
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
