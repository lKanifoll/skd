/**
 * Identifier model module
 * @module nosql/card
 * @see IdentifierModel
 */

const redis = require('redis')
const intel = require('intel')
const path = require('path')
const config = require('config')
const VisitorModel = require('./visitor')
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.CARD')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * Class IdentifierModel represents identifier in database
 * @alias IdentifierModel
 */
class IdentifierModel {
  /**
   * @typedef IdentifierModel.IdentifierParameters
   * @type {Object}
   * @property {string} code        - identifier code (primary key)
   * @property {number} privilege   - identifier privilege level
   * @property {boolean} disposable - if identifier disposable flag
   * @property {number} expire      - identifier expiration timestamp
   * @property {string} user_uuid   - user (staff: {@link module:nosql/staff~StaffModel StaffModel}
   *                                  or visitor: {@link module:nosql/visitor~VisitorModel VisitorModel})
   *                                  UUID to whom identifier attached or empty string
   * @property {string} [comment]   - card optional description
   * @property {'qr' | 'barcode' | 'card'} [format] - format of identifier
   * @property {string[]} [ext_privileges] - card extended privileges
   */

  /**
   * @typedef IdentifierModel.AffectedUser
   * @type {Object}
   * @property {String} uuid - affected user uuid
   * @property {String} name - affected user full name
   */

  /**
   * @typedef IdentifierModel.DeletionResult
   * @type {Object}
   * @property {IdentifierModel} card                       - deleted card model
   * @property {IdentifierModel.AffectedUser} [affected_user] - affected user data
   */

  /**
   * @typedef IdentifierModel.SearchResults
   * @type {object}
   * @property {number} cursor      - next card id in cards list to continue search
   * @property {IdentifierModel[]} cards  - found cards
   * @property {number} [count]     - overall search results count (if cursor was not specified e.g. first search)
   */

  /**
   * Audit events object type
   * @type {string}
   * @readonly
   * TODO: rename on CardModel deletion
   */
  static get TYPE() {
    return 'cards'
  }

  /**
   * Search read buffer size
   * @type {number}
   */
  static get SEARCH_CHUNK_SIZE() {
    return 100
  }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() {
    return 'cards_all'
  }

  /**
   * Models virtual list key in db
   * @type {string}
   */
  static get VIRTUAL_LIST_KEY() {
    return 'cards_all_virtual'
  }

  /**
   * Supported extender privieges desctiption
   * @type {object[]}
   */
  static get EXT_PRIVILEGES() {
    return [
      { name: 'SET_AP_STATE', description: 'Установка режима точек прохода (кроме постановки/снятия режима охраны)' },
      { name: 'SET_ON_GUARD', description: 'Постановка точки прохода на охрану' },
      { name: 'UNSET_ON_GUARD', description: 'Снятие точки прохода с охраны' },
      { name: 'START_AUTOMATION', description: 'Запуск автоматизации' },
      { name: 'CONFIRM_ACCESS', description: 'Подтверждение прохода' },
      { name: 'EASY_ACCESS', description: 'Упрощенный проход' },
    ]
  }

  /**
   * Data template for virtual cards
   * @type {object[]}
   */
  static get VIRTUAL_CARD_TEMPLATE() {
    return {
      "code": "",
      "privilege": 1,
      "disposable": false,
      "expire": new Date().getTime() + (1000 * 60 * 60 * 24 * 365 * 5),
      "comment": "Виртуальная карта для биометрии",
      "user_uuid": "",
      "virtual": 1,
      "ext_privileges": ""
    }
  }

  /**
   * Get overall cards count
   * @return {Promise<number>} promise with overall cards count
   */
  static count() {
    return new Promise((resolve, reject) => {
      db.llen('cards_all', (err, res) => {
        if (err) {
          return reject(`Error getting cards list length: ${err}`)
        }
        resolve(parseInt(res, 10))
      })
    })
  }

  /**
   * Get all cards codes
   * @return {Promise<string[]>} - codes list
   */
  static readAllIds() {
    return Util.readModelList(db, 'cards_all')
  }

  /**
   * Get all cards from database
   * @details Scan for cards:*, then get fields for every card
   * @returns {Promise<IdentifierModel[]>} promise with array of cards
   */
  static readAll() {
    return Util.listModels(db, 'cards_all', 'card:', IdentifierModel, 'card')
  }

  /**
   * Read list of cards
   * @param  {number[]} codes - card codes list
   * @return {Promise<CardMode[]>}       promise with read models array
   */
  static readList(codes) {
    return Util.readModels(db, codes.map(code => `card:${code}`), IdentifierModel, 'card')
  }

  /**
   * Read page of cards of full cards list
   * @param  {number}  id   - page id
   * @param  {number}  size - page size
   * @return {Promise<IdentifierModel[]>}      promise with read models array
   */
  static async readPage(id, size) {
    return Util.readModelsPage(db, id, size, 'cards_all', 'card:', IdentifierModel, 'card')
  }

  /**
   * Find card by it code
   * @param  {number} code card code
   * @returns {Promise<IdentifierModel|null>} promise with instance of IdentifierModel or error
   */
  static findById(code) {
    return Util.readModel(db, `card:${code}`, IdentifierModel, 'card')
  }

  /**
   * Search for cards by substring in code string
   * @param  {string}  query    - substring of card code
   * @param  {number}  pageSize - search results page size
   * @param  {number}  [cursor] - card id in cards list to continue search from
   * @return {Promise<IdentifierModel.SearchResults>}          promise with search results
   */
  static async search(query, pageSize, cursor) {
    if (cursor === undefined) {
      //First search with counting all results
      const sha = LuaLoader.getScriptSha('card/search-count.lua')
      if (!sha) {
        throw new Error(`'card/search-count.lua' script is not present in db`)
      }

      let start = 0
      cursor = 0
      let count = 0
      const found = []
      for (; ;) {
        const ret = await new Promise((resolve, reject) => {
          db.evalsha(sha, 4, query, start, IdentifierModel.SEARCH_CHUNK_SIZE, pageSize - found.length, (err, res) => {
            if (err) {
              return reject(new Error(`Error executing counting script: ${err}`))
            }
            resolve(res)
          })
        })

        start = ret[0]
        if (start === 0) {
          break
        } // no cards left to count

        count += Number.parseInt(ret[1], 10)
        if (ret[2] !== 0) {
          cursor = ret[2]
        }

        for (let i = 3; i < ret.length; ++i) {
          found.push(ret[i])
        }
      }

      log.verbose(`Search by "${query}" count: ${count}, first results count: ${found.length}`)

      return {
        count,
        cursor: count == found.length ? 0 : cursor,
        identifiers: found.length ? await IdentifierModel.readList(found) : []
      }
    }

    // Next search results
    const sha = LuaLoader.getScriptSha('card/search.lua')
    if (!sha) {
      throw new Error(`'card/search.lua' script is not present in db`)
    }

    const found = []
    for (; ;) {
      const ret = await new Promise((resolve, reject) => {
        db.evalsha(sha, 4, query, cursor, IdentifierModel.SEARCH_CHUNK_SIZE, pageSize - found.length, (err, res) => {
          if (err) {
            return reject(new Error(`Error executing search script: ${err}`))
          }
          resolve(res)
        })
      })

      cursor = Number.parseInt(ret[0], 10)
      for (let i = 1; i < ret.length; ++i) {
        found.push(ret[i])
      }

      if (cursor === 0 || found.length === pageSize) {
        break
      }
    }

    return {
      cursor,
      identifiers: found.length ? await IdentifierModel.readList(found) : []
    }
  }

  /**
   * Delete card by it id
   * @param  {Number} code - card code
   * @return {Promise<IdentifierModel.DeletionResult>}      promise with deletion operation result
   */
  static deleteById(code) {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('card/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, code.toString(), (err, res) => {
          if (err) {
            reject(new Error(`Error executing delete script for card ${code}: ${err}`))
            return
          }

          if (!res) {
            reject(new RequestError(404, `Card ${code} does not exist`))
            return
          }

          replicator.replicate('card/delete.lua', [code.toString()])
            .catch(err => log.error(`Data replication error: ${err.message}`))

          const data = {}
          for (let i = 0; i < res[0].length; i += 2) {
            data[res[0][i]] = res[0][i + 1]
          }
          let userData
          if (res[1] && res[1].length >= 2) {
            userData = { uuid: res[1][0], full_name: res[1][1] }
          }
          resolve({
            identifier: new IdentifierModel(data),
            affected_user: userData
          })
        })
      } else {
        reject(new Error(`'card/delete.lua' script not present in db`))
      }
    })
  }

  /**
   * Check cards with supplied codes exist in database
   * @param  {Nunber[]} codes - card codes to check
   * @return {Promise<boolean>}       promise with true if all cards exist, false otherwise
   */
  static checkAllExist(codes) {
    const multi = db.multi()
    codes.forEach(code => {
      multi.exists(`card:${code}`, err => {
        if (err) {
          log.error(`Error checking card ${code} for existence: ${err}`)
        }
      })
    })

    return new Promise((resolve, reject) => {
      multi.exec((err, results) => {
        if (err) {
          return reject(new Error(`Error checking cards for existence: ${err}`))
        }

        let exist = true
        for (const res of results) {
          if (res instanceof redis.RedisError) {
            reject(new Error(`Error checking cards for existence: ${res}`))
            return
          }
          if (res === 0) {
            exist = false
            break
          }
        }

        resolve(exist)
      })
    })
  }

  /**
   * Get random int code in range.
   * @returns {number} promise with code.
   */
  static getRandomIntCode(min, max) {
    return Math.floor(Math.random() * (max - min) + min)
  }

  /**
   * Generate new unique code.
   * @returns {Promise<number>} promise with code.
   */
  static async generateCode(format) {
    const args = format === 'qr' ? [100_000, 999_999] : [100_000_000_000, 999_999_999_999]
    let code = IdentifierModel.getRandomIntCode(...args)
    const exists = await IdentifierModel.findById(code)

    if (exists) {
      do code = IdentifierModel.getRandomIntCode(...args)
      while (await IdentifierModel.findById(code))
    }

    return code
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

    return new Promise((resolve, reject) => {
      db[commandName](`indexes:identifier:${columnName}`, start, end, (err, results) => {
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
   * @param  {string}  columnName       - sorted column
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

   /**
   * Get UUIDs from database in range(from start to end value)
   * @param  {number} start - start value
   * @param  {number} end - end value
   * @return {Promise<string[]>}     UUIDs list
   */
   static async readInRange(start, end) {
    return new Promise((resolve, reject) => {
      db.lrange(this.LIST_KEY, start, end, (err, res) => {
        if (err) {
          return reject(new Error(`Error read staff in range: ${err}`))
        }

        resolve(res)
      })
    })
  }

  static async initIndexes() {
    const sha = LuaLoader.getScriptSha('identifier/init-indexes.lua')
    if (!sha) { throw new Error(`'identifier/init-indexes.lua' script is not present in db`) }

    let start = 0
    const now = Date.now()
    for (;;) {
      const uuids = await IdentifierModel.readInRange(
        start,
        start + IdentifierModel.SEARCH_CHUNK_SIZE
      ).catch((err) => {
        log.error(err.message)
        throw new Error(err)
      })

      const uuidsStr = JSON.stringify(uuids)
      await new Promise((resolve, reject) => {
        db.evalsha(sha, 2, uuidsStr, now, (err, res) => {
          if (err) { return reject(new Error(`Error executing init-indexes script: ${err}`)) }
          resolve(res)
        })
      }).catch((err) => {
        log.error(err.message)
        throw new Error(err)
      })

      start += uuids.length
      if (!start || !uuids.length) {
        break
      }
    }
  }

  static async deleteExpiredIdentifiers(){
    let id = 1
    for (;;) {
      const identifiersModels = await this.readPage(id, this.SEARCH_CHUNK_SIZE)

      for (let i = 0; i < identifiersModels.length; i++) {
        const model = identifiersModels[i]
        const isExpired = model.active_to <= Date.now()

        if (isExpired) {
          const visitor = await VisitorModel.findById(model.user_uuid)
          if (visitor) {
            if (visitor.status === 'ACTIVE:INNER') {
              await visitor.update({
                ...visitor.json(),
                status: 'VIOLATION',
                identifier_format: ''
             })

             VisitorModel.sendAlertNotification(visitor, 'Посетитель на территории! Идентификатор не активен')
            } else {
              if (visitor.status !== 'VIOLATION') {
                const isVisitorWalked = !!visitor.first_access
                await visitor.update({
                  ...visitor.json(),
                  status: isVisitorWalked ? 'ARCHIVE' : 'NOT-COME',
                  identifier_format: ''
                })
              }
            }
          }
          if (!model.no_expire_delete && model.format !== 'card') {
            await model.delete()
          }
        }
      }

      if(!identifiersModels.length) {
        break
      }

      id++
    }
  }

  /**
   * Create new virtual card.
   * @returns {Promise} empty promise
   */
  static async createVirtual() {
    let cardCode = await IdentifierModel.makeVirtualWiegand26()
    const data = IdentifierModel.VIRTUAL_CARD_TEMPLATE
    const exists = await IdentifierModel.findById(cardCode)
    if (exists) {
      do cardCode = await IdentifierModel.makeVirtualWiegand26(cardCode)
      while (await IdentifierModel.findById(cardCode))
    }
    data.code = cardCode
    const vcard = await new IdentifierModel(data).create().catch(e => e)
    if (vcard instanceof Error) {
      return Promise.reject(vcard)
    }
    return cardCode
  }

  static async getClusterPrefix(format = 'dec') {
    const serialBin = parseInt(config.serial).toString(2).split("")
    let delta = 8 - serialBin.length
    const data = parseInt((delta > 0 ? [...Array(delta).fill(0), ...serialBin] : serialBin.slice(-8)).join(""), 2)
    const iset = await new Promise((resolve, reject) => {
      db.set('virtual_card_prefix', data, (error) => {
        if (error) reject(error)
        resolve(true)
      })
    }).catch(e => e)
    if (iset instanceof Error) {
      return iset
    }
    const prefixDec = parseInt(data, 10)
    let octet
    switch (format) {
      case 'dec':
        return prefixDec
      case 'bin':
        octet = prefixDec.toString(2)
          .split("")
          .map(i => parseInt(i))
        delta = 8 - octet.length
        return delta > 0 ? [...Array(delta).fill(0), ...octet] : octet
      default:
        log.error('Wrong prefix format')
        return Error('Wrong prefix format')
    }
  }

  static async makeVirtualWiegand26(lastCard) {
    if (!lastCard) {
      [lastCard] = await IdentifierModel.getLastVirtualCard()
    }
    const prefix = await IdentifierModel.getClusterPrefix('bin')
    let last = 0
    if (lastCard) {
      last = IdentifierModel.cropVirtualWiegand26Index(lastCard)
    }
    let number = (last + 1).toString(2).split("").map(i => parseInt(i))
    const delta = 16 - number.length
    delta > 0 && (number = [...Array(delta).fill(0), ...number])
    const parity = +[...prefix, ...number].slice(0, 13).reduce((prev, cur) => prev ^ cur)
    const subParity = +![...prefix, ...number].slice(13, 25).reduce((prev, cur) => prev ^ cur)
    return parseInt([...[parity], ...prefix, ...number, ...[subParity]].join(""), 2).toString()
  }

  static getLastVirtualCard() {
    return new Promise((resolve, reject) => {
      db.lrange(IdentifierModel.VIRTUAL_LIST_KEY, -1, -1, (error, result) => {
        if (error) reject(error)
        resolve(result)
      })
    })
  }

  static cropVirtualWiegand26Index(cardCode, format = "dec") {
    let bin = parseInt(cardCode).toString(2).split("").map(i => parseInt(i))
    const delta = 26 - bin.length
    delta > 0 && (bin = [...Array(delta).fill(0), ...bin])
    return format === 'dec' ? parseInt(bin.slice(9, 25).join(""), 2) : bin.slice(9, 25)
  }

  static cropVirtualWiegand26Prefix(cardCode, format = "dec") {
    let bin = parseInt(cardCode).toString(2).split("").map(i => parseInt(i))
    const delta = 26 - bin.length
    delta > 0 && (bin = [...Array(delta).fill(0), bin])
    return format === 'dec' ? parseInt(bin.slice(1, 9).join(""), 2) : bin.slice(1, 9)
  }


  /**
   * Create new IdentifierModel instance from raw card parameters
   * @param {IdentifierModel.CardParameters} options - raw card parameters
   */
  constructor(options) {
    this.data_ = options
    this.data_.privilege = Number.parseInt(this.data_.privilege, 10)
    this.data_.disposable = !!options.disposable
    this.data_.format = options.format || 'card'
    this.data_.active_from = options.active_from ? Number.parseInt(options.active_from, 10) : Date.now()
    this.data_.active_to = Number.parseInt(options.active_to || options.expire, 10) || 0
    this.data_.no_expire_delete = !!options.no_expire_delete
    if (!this.data_.user_uuid) {
      this.data_.user_uuid = ''
    }
    if (!this.data_.comment) {
      this.data_.comment = ''
    }
    this.privilegeModified_ = false
    this.data_.ext_privileges = Array.isArray(options.ext_privileges) ? options.ext_privileges.join(',') : (options.ext_privileges || '')
  }

  /** @type {number} */
  get code() {
    return this.data_.code
  }

  /** @type {boolean} */
  get no_expire_delete() {
    return this.data_.no_expire_delete
  }

  get active_to(){
    return this.data_.active_to
  }

  get active_from(){
    return this.data_.active_from
  }

  /** @type {number} */
  get privilege() {
    return this.data_.privilege
  }

  /**
   * @type {string}
   * @see StaffModel
   */
  get user_uuid() {
    return this.data_.user_uuid
  }

  /** @type {string} */
  get comment() {
    return this.data_.comment
  }

  /** @type {string} */
  get format() {
    return this.data_.format
  }

  /** @type {bool} */
  get privilege_modified() {
    return this.privilegeModified_
  }

  /** @type {number|string|undefined} */
  get rev_id() {
    return this.data_.rev_id
  }

  /**
   * Set card data replication revision
   * @param {number|string} revision - card revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return new Promise((resolve, reject) => {
      db.hset('card:' + this.code, 'rev_id', revision, err => {
        if (err) {
          return reject(new Error(`Error setting revision to card ${this.code}: ${err.message}`))
        }
        resolve()
      })
    })
  }

  /**
   * Create new card. Throws error if card with specified code already exists
   * @returns {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('identifier/create.lua')
      if (sha) {
        db.evalsha(sha, 1, this.code, JSON.stringify(this.data_), (err, res) => {
          if (err) {
            reject(new Error(`Error creating card ${this.code}: ${err}`))
            return
          }
          if (res === 'ok') {
            replicator.replicate('identifier/create.lua', [this.code.toString()], [JSON.stringify(this.data_)])
              .catch(err => log.error(`Data replication error: ${err.message}`))
            resolve()
          } else {
            // Сообщение об ошибке передается третим элементом массива
            if (res && res[0] === 'error' && res[2]) {
              reject(new RequestError(res[1], res[2]))
            } else {
              reject(new RequestError(409, `Такой идентификатор уже существует ${this.code}`))
            }
          }
        })
      } else {
        reject(new Error(`'card/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update card parameters
   * @param {IdentifierModel.CardParameters} data - raw card parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
    data.ext_privileges = Array.isArray(data.ext_privileges) ? data.ext_privileges.join(',') : (data.ext_privileges || '')
    this.privilegeModified_ = this.data_.privilege !== data.privilege
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('identifier/update.lua')
      if (sha) {
        db.evalsha(sha, 1, this.code.toString(), JSON.stringify(this.data_), err => {
          if (err) {
            reject(new Error(`Error recording card ${this.code}: ${err}`))
            return
          }
          replicator.replicate('identifier/update.lua', [this.code.toString()], [JSON.stringify(this.data_)])
            .catch(err => log.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'identifier/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete card from database
   * @returns {Promise<IdentifierModel.AffectedUser>|Promise} if user was affected -
   * promise with {IdentifierModel.AffectedUser}, otherwise - empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('card/delete.lua')
      if (sha) {
        db.evalsha(sha, 1, this.code.toString(), (err, res) => {
          if (err) {
            reject(new Error(`Error executing delete script for card ${this.code}: ${err}`))
          } else {
            if (res) {
              replicator.replicate('card/delete.lua', [this.code.toString()])
                .catch(err => log.error(`Data replication error: ${err.message}`))

              // Если удаляется не привязанная карта res[1] = undefined
              resolve({ uuid: res[1] ? res[1][0] : '', name: res[1] ? res[1][1] :  '' })
            } else {
              reject(new RequestError(404, `Card ${this.code} does not exist`))
            }
          }
        })
      } else {
        reject(new Error(`'card/delete.lua' script not present in db`))
      }
    })
  }

  /**
   * Get card model internal data as json
   * @returns {IdentifierModel.CardParameters} card data
   */
  json() {
    delete this.data_.rev_id
    this.data_.ext_privileges = this.data_.ext_privileges ? this.data_.ext_privileges.split(',') : []
    return this.data_
  }
}

module.exports = IdentifierModel
