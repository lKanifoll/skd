class Util {
  static scan(db, cursor, pattern, staff, callback) {
    db.scan(cursor, 'match', pattern, (err, result) => {
      if (err) {
        callback(err, null)
      } else {
        result[1].forEach(data => { staff.push(data) })
        cursor = result[0]
        if(cursor === '0') {
          callback(null, staff)
        } else {
          Util.scan(db, cursor, pattern, staff, callback)
        }
      }
    })
  }
}

module.exports = Util
