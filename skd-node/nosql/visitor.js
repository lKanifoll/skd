const UserModel = require('./user')

/**
 * Visitor model module
 * @module nosql/staff
 * @see module:nosql/visitor
 * @see module:nosql/identifier
 */
const config = require('config')
const dbManager = require('../util/redis-manager')

const intel = require('intel')
const log = intel.getLogger('REST.MODEL.VISITOR')
const db = dbManager.createConnection(config.redis_main, log)


/**
 * Class VisitorModel represents visitor
 * @alias VisitorModel
 */
class VisitorModel extends UserModel {
  /**
   * Visitor class type
   * @type {String}
   * @readonly
   */
  static get TYPE() { return 'visitor' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'visitors_all' }

  get first_access() { return this.data_.first_access }

  get status() { return this.data_.status }

  // Get visitors with specified status.
  static async statusCount(status) {
    let count = 0
    let pageId = 1

    for (;;) {
      const visitors = await VisitorModel.readPage(pageId, VisitorModel.SEARCH_CHUNK_SIZE)

      for (let i = 0; i < visitors.length; i++) {
        if (visitors[i].status === status) {
          count++
        }
      }

      if (!visitors.length) {
        break;
      }

      pageId++
    }

    return { count }
  }

  /**
   * Read sorted staff from zset
   * @param  {number} start - start value
   * @param  {number} end - end value
   * @param  {'ASC' | 'DESC'}  direction - sorting direction
   * @return {Promise<UserModel[]>}   promise with read models array
   */
  static async readSortedStaff(start, end, direction, columnName){
    const commandName = direction === 'DESC' ? 'zrevrange': 'zrange'
    if (columnName === 'full_name') {
      columnName = 'surname'
    }

      return new Promise((resolve, reject) => {
      db[commandName](`indexes:${this.TYPE}:${columnName}`, start, end, (err, results) => {
        if (err) { reject(new Error(`Error reading from redis zset: ${err}`)) }
        else { resolve(results) }
      })
    }).catch((err) => {
      log.error(err.message)
      throw new Error(err)
    })
  }

  /**
   * Read sorted by surname page of employees of full staff list
   * @param  {number}  id                      - page id
   * @param  {number}  size                    - page size
   * @param  {'ASC' | 'DESC'}  direction       - sorting direction
   * @return {Promise<UserModel[]>}      promise with read models array
   */
  static async readSortedPage(id, size, direction, columnName) {
    const start = (id - 1)*size
    const end = id*size - 1

    const staff = await this.readSortedStaff(start, end, direction, columnName)
    const uuids = staff.map(uuid => this.findById(uuid.split(':')[1]))

    const sortedStaff = await Promise.all(uuids).catch((err) => {
      log.error(err.message)
      throw new Error(err)
    })

    return sortedStaff
  }
}

module.exports = VisitorModel
