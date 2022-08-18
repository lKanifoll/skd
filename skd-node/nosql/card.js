/**
 * Card model module
 * @module nosql/card
 * @see CardModel
 */

const redis = require('redis')
const intel = require('intel')
const path = require('path')
const config = require('config')
const Util = require(path.join(__dirname, './util'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))
const os = require("os")

const log = intel.getLogger('REST.MODEL.CARD')
const db = dbManager.createConnection(config.redis_main, log)

/**
 * Class CardModel represents card in database
 * @alias CardModel
 */
class CardModel {
  /**
   * @typedef CardModel.CardParameters
   * @type {Object}
   * @property {string} code        - card code (primary key)
   * @property {number} privilege   - card privilege level
   * @property {boolean} disposable - if card disposable flag
   * @property {number} expire      - card expiration timestamp
   * @property {string} user_uuid   - user (staff: {@link module:nosql/staff~StaffModel StaffModel}
   *                                  or visitor: {@link module:nosql/visitor~VisitorModel VisitorModel})
   *                                  UUID to whom card attached or empty string
   * @property {string} [comment]   - card optional description
   * @property {string[]} [ext_privileges] - card extended privileges
   */

  /**
   * @typedef CardModel.AffectedUser
   * @type {Object}
   * @property {String} uuid - affected user uuid
   * @property {String} name - affected user full name
   */

  /**
   * @typedef CardModel.DeletionResult
   * @type {Object}
   * @property {CardModel} card                       - deleted card model
   * @property {CardModel.AffectedUser} [affected_user] - affected user data
   */

  /**
   * @typedef CardModel.SearchResults
   * @type {object}
   * @property {number} cursor      - next card id in cards list to continue search
   * @property {CardModel[]} cards  - found cards
   * @property {number} [count]     - overall search results count (if cursor was not specified e.g. first search)
   */

  /**
   * Audit events object type
   * @type {string}
   * @readonly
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
      { name: 'CONFIRM_ACCESS', description: 'Подтверждение прохода' }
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
   * @returns {Promise<CardModel[]>} promise with array of cards
   */
  static readAll() {
    return Util.listModels(db, 'cards_all', 'card:', CardModel, 'card')
  }

  /**
   * Read list of cards
   * @param  {number[]} codes - card codes list
   * @return {Promise<CardMode[]>}       promise with read models array
   */
  static readList(codes) {
    return Util.readModels(db, codes.map(code => `card:${code}`), CardModel, 'card')
  }

  /**
   * Read page of cards of full cards list
   * @param  {number}  id   - page id
   * @param  {number}  size - page size
   * @return {Promise<CardModel[]>}      promise with read models array
   */
  static async readPage(id, size) {
    return Util.readModelsPage(db, id, size, 'cards_all', 'card:', CardModel, 'card')
  }

  /**
   * Find card by it's code
   * @param  {number} code card code
   * @returns {Promise<CardModel|null>} promise with instance of CardModel or error
   */
  static findById(code) {
    return Util.readModel(db, `card:${code}`, CardModel, 'card')
  }

  /**
   * Search for cards by substring in code string
   * @param  {string}  query    - substring of card code
   * @param  {number}  pageSize - search results page size
   * @param  {number}  [cursor] - card id in cards list to continue search from
   * @return {Promise<CardModel.SearchResults>}          promise with search results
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
          db.evalsha(sha, 4, query, start, CardModel.SEARCH_CHUNK_SIZE, pageSize - found.length, (err, res) => {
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
        cards: found.length ? await CardModel.readList(found) : []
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
        db.evalsha(sha, 4, query, cursor, CardModel.SEARCH_CHUNK_SIZE, pageSize - found.length, (err, res) => {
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
      cards: found.length ? await CardModel.readList(found) : []
    }
  }

  /**
   * Delete card by it's id
   * @param  {Number} code - card code
   * @return {Promise<CardModel.DeletionResult>}      promise with deletion operation result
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
            card: new CardModel(data),
            affected_user: userData
          })
        })
      } else {
        reject(new Error(`'card/delete.lua' script not present in db`))
      }
    })
  }

  /**
   * Check cards with supplied codes exist in data base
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
   * Create new virtual card.
   * @returns {Promise} empty promise
   */
  static async createVirtual() {
    let cardCode = await CardModel.makeVirtualWiegand26()
    const data = CardModel.VIRTUAL_CARD_TEMPLATE
    const exists = await CardModel.findById(cardCode)
    if (exists) {
      do cardCode = await CardModel.makeVirtualWiegand26(cardCode)
      while (await CardModel.findById(cardCode))
    }
    data.code = cardCode
    const vcard = await new CardModel(data).create().catch(e => e)
    if (vcard instanceof Error) {
      return Promise.reject(vcard)
    }
    return cardCode
  }

  static async getClusterPrefix(format = 'dec') {
    const data = await new Promise((resolve, reject) => {
      db.get("virtual_card_prefix", (error, data) => {
        if (error) return reject(error)
        if (data) return resolve(data)
        const list = os.networkInterfaces()
        const iface = Object.keys(list).find(name => name === config.network_iface_name)
        const eth0 = iface ? list[iface].find(data => data.family === 'IPv4' && data.address.indexOf('169.254.') !== 0) : null
        if (!eth0) {
          log.error('No active interfaces found')
          return reject(Error('No active network interfaces found'))
        }
        resolve(parseInt(eth0.address.split(".").slice(-1).join()))
      })
    }).catch(e => e)
    if (data instanceof Error) {
      return data
    }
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
    let octet, delta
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
      [lastCard] = await CardModel.getLastVirtualCard()
    }
    const prefix = await CardModel.getClusterPrefix('bin')
    let last = 0
    if (lastCard) {
      last = CardModel.cropVirtualWiegand26Index(lastCard)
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
      db.lrange(CardModel.VIRTUAL_LIST_KEY, -1, -1, (error, result) => {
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
   * Create new CardModel instance from raw card parameters
   * @param {CardModel.CardParameters} options - raw card parameters
   */
  constructor(options) {
    this.data_ = options
    this.data_.privilege = Number.parseInt(this.data_.privilege, 10)
    this.data_.disposable = !!options.disposable
    this.data_.expire = options.expire ? Number.parseInt(options.expire, 10) : 0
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
      const sha = LuaLoader.getScriptSha('card/create.lua')
      if (sha) {
        db.evalsha(sha, 1, this.code, JSON.stringify(this.data_), (err, res) => {
          if (err) {
            reject(new Error(`Error creating card ${this.code}: ${err}`))
            return
          }
          if (res === 'ok') {
            replicator.replicate('card/create.lua', [this.code.toString()], [JSON.stringify(this.data_)])
              .catch(err => log.error(`Data replication error: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(409, `Card ${this.code} already exists`))
          }
        })
      } else {
        reject(new Error(`'card/create.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Update card parameters
   * @param {CardModel.CardParameters} data - raw card parameters
   * @returns {Promise} empty promise or error
   */
  update(data) {
    data.ext_privileges = Array.isArray(data.ext_privileges) ? data.ext_privileges.join(',') : (data.ext_privileges || '')
    this.privilegeModified_ = this.data_.privilege !== data.privilege
    data.rev_id = Number.parseInt(this.data_.rev_id, 10) + 1
    this.data_ = data

    return new Promise((resolve, reject) => {
      const sha = LuaLoader.getScriptSha('card/update.lua')
      if (sha) {
        db.evalsha(sha, 1, this.code.toString(), JSON.stringify(this.data_), err => {
          if (err) {
            reject(new Error(`Error recording card ${this.code}: ${err}`))
            return
          }
          replicator.replicate('card/update.lua', [this.code.toString()], [JSON.stringify(this.data_)])
            .catch(err => log.error(`Data replication error: ${err.message}`))
          resolve()
        })
      } else {
        reject(new Error(`'card/update.lua' sha1 was not found`))
      }
    })
  }

  /**
   * Delete card from database
   * @returns {Promise<CardModel.AffectedUser>|Promise} if user was affected -
   * promise with {CardModel.AffectedUser}, otherwise - empty promise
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
              resolve({ uuid: res[1][0], name: res[1][1] })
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
   * @returns {CardModel.CardParameters} card data
   */
  json() {
    delete this.data_.rev_id
    this.data_.ext_privileges = this.data_.ext_privileges ? this.data_.ext_privileges.split(',') : []
    return this.data_
  }
}

module.exports = CardModel
