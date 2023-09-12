/**
 * User model module
 * @module nosql/staff
 * @see module:nosql/user
 * @see module:nosql/identifier
 */

const intel = require('intel')
const path = require('path')
const Util = require('./util')
const config = require('config')
const fs = require('fs')
const yaml = require('js-yaml')
const AccessTokenModel = require('./access-token')
const AccessProfileModel = require('./access-profile')
const { v1: genUuid } = require('uuid')
const RequestError = require('../util/request-error')
const LuaLoader = require('../util/lua-loader')
const replicator = require('../util/replicator')
const dbManager = require('../util/redis-manager')
const SwaggerGenerator = require('../util/swagger-generator');

const log = intel.getLogger('REST.MODEL.USER')
const db = dbManager.createConnection(config.redis_main, log)

const props = {
  staff: {},
  visitor: {},
}
async function readUserProps(type) {
  let lastError = null
  for (let i = 0; i < 500; ++i) {
    await new Promise(resolve => setTimeout(resolve, 100))
    try {
      props[type] = yaml.safeLoad(await fs.promises.readFile(path.join(SwaggerGenerator.basePath, `definitions/${type}.yaml`), 'utf-8'))[type].properties
      // props = yaml.safeLoad(fs.readFileSync(path.join(__dirname, '../swagger/definitions/staff.yaml'), 'utf-8')).staff.properties
      return
    } catch(err) {
      lastError = err
    }
  }

  throw lastError
}
readUserProps('staff').catch((err) =>
  log.error(`Error getting staff properties configuration: ${err.message}`)
)
readUserProps('visitor').catch((err) =>
  log.error(`Error getting visitor properties configuration: ${err.message}`)
)

process.on('StaffPropsChanged', () => {
  readUserProps('staff').catch((err) =>
    log.error(`Error getting staff properties configuration: ${err.message}`)
  )
  readUserProps('visitor').catch((err) =>
    log.error(`Error getting visitor properties configuration: ${err.message}`)
  )
})

function capFirst(string) {
  if (!string) {
    return string
  }
  return (
    string.charAt(0).toLocaleUpperCase() + string.slice(1).toLocaleLowerCase()
  )
}

function checkSurnameOrName(name, surname, options) {
  return name.startsWith(options.surname) || surname.startsWith(options.surname)
}

function checkSurnameAndName(name, surname, options) {
  return name.startsWith(options.name) && surname.startsWith(options.surname)
}

/**
 * Class UserModel represents user
 * @alias UserModel
 */
class UserModel {
  /**
   * @typedef UserModel.StaffParameters
   * @type {Object}
   * @property {String} uuid
   * @property {String} name
   * @property {String} second_name
   * @property {String} surname
   * @property {String} access_profile - user access profile UUID
   * @property {object} biometry - JSON of added biometrics keys
   * @property {Number[]} cards - array of attached cards codes ({@link module:nosql/card})
   */

  /**
   * @typedef UserModel.UserFilter
   * @type {object}
   * @property {string} staff_property_name
   * @property {string} staff_property_value
   */

  /**
   * Audit events object type
   * @type {String}
   * @readonly
   */
  static get TYPE() { return 'user' }

  /**
   * Models list key in db
   * @type {string}
   */
  static get LIST_KEY() { return 'user_all' }

  /**
   * Search read buffer size
   * @type {number}
   */
  static get SEARCH_CHUNK_SIZE() { return 100 }

  static timers = {}

  /**
   * Get user count
   * @param  {UserModel.StaffFilter} [filter] - count filtered staff
   * @return {Promise<number>} promise with staff count
   */
  static async count(filter) {
    if (!filter) { return Util.countModels(db, this.LIST_KEY) }

    const sha = LuaLoader.getScriptSha('staff/filter-count.lua')
    if (!sha) { throw new Error(`'staff/filter-count.lua' script is not present in db`) }

    let count = 0
    let cursor = 0
    for (;;) {
      const res = await new Promise((resolve, reject) => {
        db.evalsha(sha, 5, filter.staff_property_name, filter.staff_property_value,
            cursor, UserModel.SEARCH_CHUNK_SIZE, 0, this.TYPE, this.LIST_KEY, (err, res) => {
          if (err) { return reject(new Error(`Error executing filter-count script: ${err}`)) }
          resolve(res)
        })
      })

      cursor = res[0]
      if (cursor == 0) { return count }
      count += Number.parseInt(res[1], 10)
    }
  }

  /**
   * Get all user ids
   * @return {Promise<string[]>} - UUIDs list
   */
  static readAllIds() {
    return Util.readModelList(db, this.LIST_KEY)
  }

  /**
   * Get all users from database.
   * Scans for users, then gets fields for every user in found staff
   * @returns {Promise<UserModel[]>} promise with staff array
   */
  static async readAll() {
    const staff = await Util.listModels(db, this.LIST_KEY, `${this.TYPE}:`, this, 'employee')
    await Promise.all(staff.map(employee => employee.onRead()))
    return staff
  }

  /**
   * Get all users from database.
   * Scans for users, then gets fields for every employee in found staff
   * @returns {Promise<UserModel[]>} promise with staff array
   */
  static async readAllBanned() {
    const staff = await Util.listModels(db, 'staff_banned_all', 'staff:', this, 'employee')
    await Promise.all(staff.map(employee => employee.onRead()))
    return staff
  }

  /**
   * Read users list
   * @param  {string[]} staff - staff UUIDs list
   * @return {Promise<UserModel[]>}       promise with read models array
   */
  static async readList(staff) {
    const models = await Util.readModels(db, staff.map(uuid => `${this.TYPE}:${uuid}`), this, 'employee')
    await Promise.all(models.map(employee => employee.onRead()))
    return models
  }

  /**
   * Read page of employees of full staff list
   * @param  {number}  id                      - page id
   * @param  {number}  size                    - page size
   * @return {Promise<UserModel[]>}      promise with read models array
   */
  static async readPage(id, size) {
    const staff = await Util.readModelsPage(db, id, size, this.LIST_KEY, `${this.TYPE}:`, this, this.TYPE)
    await Promise.all(staff.map(employee => employee.onRead()))
    return staff
  }

  /**
   * Read sorted staff from zset
   * @param  {number} start - start value
   * @param  {number} end - end value
   * @param  {'ASC' | 'DESC'}  direction - sorting direction
   * @return {Promise<UserModel[]>}   promise with read models array
   */
  static async readSortedStaff(start, end, direction){
    const commandName = direction === 'DESC' ? 'zrevrange': 'zrange'

    return new Promise((resolve, reject) => {
      db[commandName](`indexes:${this.TYPE}:surname`, start, end, (err, results) => {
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
  static async readSortedPage(id, size, direction) {
    const start = (id - 1)*size
    const end = id*size - 1

    const staff = await this.readSortedStaff(start, end, direction)
    const uuids = staff.map(uuid => this.findById(uuid.split(':')[1]))

    const sortedStaff = await Promise.all(uuids).catch((err) => {
      log.error(err.message)
      throw new Error(err)
    })

    return sortedStaff
  }

  /**
   * Initializes non-existing indexes for indexes:staff:surname zset
   */
  static async initSurnameIndexes() {
    const sha = LuaLoader.getScriptSha('staff/init-surname-indexes.lua')
    if (!sha) { throw new Error(`'staff/init-surname-indexes.lua' script is not present in db`) }

    let start = 0
    for (;;) {
      const uuids = await UserModel.readInRange(
        start,
        start + UserModel.SEARCH_CHUNK_SIZE
      ).catch((err) => {
        log.error(err.message)
        throw new Error(err)
      })

      const uuidsStr = JSON.stringify(uuids)
      await new Promise((resolve, reject) => {
        db.evalsha(sha, 1, uuidsStr, (err, res) => {
          if (err) { return reject(new Error(`Error executing init-surname-indexes script: ${err}`)) }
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

  /**
   * Find user with specified UUID from users
   * @param  {string} uuid - users's UUID
   * @returns {Promise<UserModel|null>}      found user or null
   */
  static async findById(uuid) {
    const employee = await Util.readModel(db, `${this.TYPE}:${uuid}`, this, 'employee')
    if (employee) {
      await employee.onRead()
      return employee
    } else {
      return null
    }
  }

  /**
   * Exist test model by id
   * @param  {string|number} uuid - user login
   * @return {Promise<boolean>}     exist or not exist id for current model
   */
  static async exists(uuid) {
    return await Util.exists(db, `staff:${uuid}`, this, 'employee')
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

  /**
   * Get name, surname and filter fields values for given UUIDs
   * @param  {string[]} uuids - given UUIDs
   * @param  {string[]} filterProps - filter properties
   * @return {Promise<string[][]>}     promise with fields values list
   */
  static async readFieldsWithFilters(uuids, filterProps) {
    const promises = []
    for (let i = 0; i < uuids.length; i++) {
      const promise = new Promise((resolve, reject) => {
        db.hmget(
          `${this.TYPE}:${uuids[i]}`,
          'name',
          'surname',
          ...filterProps,
          (err, res) => {
            if (err) {
              return reject(new Error(`Error read staff fields: ${err}`))
            }

            resolve(res)
          }
        )
      })

      promises.push(promise)
    }

    return Promise.all(promises)
  }

  /**
   * Search for user by SNS
   * @param {Object} options                         - search parameters
   * @param {string} options.surname                 - employee surname prefix
   * @param {string} options.name                    - employee name prefix
   * @param {number} options.page_size               - search results page size
   * @param {number} [options.cursor]                - search cursor
   * @param {Object.<string, string>} [options.filter]        - search filters by staff property
   * @return {Promise<UserModel[]>}         promise with found UserModel array or error
   */
  static async multiSearch(options) {
    const { filter: filterParam, direction } = options

    const filterProps = filterParam ? Object.keys(filterParam) : []
    const filterValues = filterParam ? Object.values(filterParam) : []

    if (!options.surname) {
      options.surname = options.name
      options.name = ''
    }

    const compareFn = options.name ? checkSurnameAndName : checkSurnameOrName

    if (options.cursor === undefined) {
      let start = 0
      let count = 0
      let uuids
      const found = []
      options.cursor = 0
      for (;;) {
        options.page_size - found.length

        if (direction) {
          const staff = await this.readSortedStaff(
            start,
            start + this.SEARCH_CHUNK_SIZE,
            direction,
            options?.column_name
          ).catch((err) => {
            log.error(err.message)
            throw new Error(err)
          })
          uuids = staff.map((uuid) => uuid.split(':')[1])
        } else {
          uuids = await this.readInRange(
            start,
            start + this.SEARCH_CHUNK_SIZE,
          ).catch((err) => {
          log.error(err.message)
          throw new Error(err)
          })
        }

        const fields = await this.readFieldsWithFilters(
          uuids,
          filterProps
        ).catch((err) => {
          log.error(err.message)
          throw new Error(err)
        })

        fields.forEach(([name, surname, ...filters], index) => {
          let compare
          if (filterParam && options.surname) {
            compare = filters.every(
              (filter, i) =>
                (filter === filterValues[i] || filterValues[i] === '' && !filter)  && compareFn(name, surname, options)
            )
          } else if (filterParam && !options.surname) {
            compare = filters.every((filter, i) => filter === filterValues[i] || filterValues[i] === '' && !filter)
          } else {
            compare = compareFn(name, surname, options)
          }

          if (compare) {
            count++

            if (count <= options.page_size) {
              found.push(uuids[index])
              options.cursor = start + index + 1
            }
          }
        })

        start += uuids.length
        if (!start || !uuids.length) {
          break
        } // no staff left to count
      }

      log.verbose(`Search by "${options.surname} ${options.name}", filter: ${JSON.stringify(options.filter)} count: ${count}, first results count: ${found.length}`)

      return {
        count,
        cursor: count === found.length ? 0 : options.cursor,
        [this.TYPE]: found.length ? await this.readList(found) : [],
      }
    }

    const found = []
    let count = 0
    let uuids
    for (;;) {
      const start = options.cursor
      options.page_size - found.length
      if(direction){
        const staff = await this.readSortedStaff(
          start,
          start + this.SEARCH_CHUNK_SIZE,
          direction
        ).catch((err) => {
          log.error(err.message)
          throw new Error(err)
        })
        uuids = staff.map((uuid) => uuid.split(':')[1])
      } else {
        uuids = await this.readInRange(
          start,
          start + this.SEARCH_CHUNK_SIZE,
        ).catch((err) => {
        log.error(err.message)
        throw new Error(err)
      })
      }
      const fields = await this.readFieldsWithFilters(uuids, filterProps).catch((err) => {
        log.error(err.message)
        throw new Error(err)
      })

      for (let index = 0; index < fields.length; index++) {
        const [name, surname, ...filters] = fields[index]

        let compare
        if (filterParam && options.surname) {
          compare = filters.every(
            (filter, i) =>
              (filter === filterValues[i] || filterValues[i] === '' && !filter ) && compareFn(name, surname, options)
          )
        } else if (filterParam && !options.surname) {
          compare = filters.every((filter, i) => filter === filterValues[i] || filterValues[i] === '' && !filter)
        } else {
          compare = compareFn(name, surname, options)
        }

        if (compare) {
          found.push(uuids[index])
          count++

          if (count >= options.page_size) {
            options.cursor += index + 1
            break
          }
        }
      }

      if (options.cursor === start) {
        options.cursor = start + uuids.length
      }

      if (options.cursor >= (await this.count())) {
        options.cursor = 0
      }

      if (
        !options.cursor ||
        found.length === options.page_size ||
        !uuids.length
      ) {
        break
      }
    }

    return {
      cursor: options.cursor,
      [this.TYPE]: found.length
        ? await this.readStaffData(found.map((uuid) => `${this.TYPE}:${uuid}`))
        : [],
    }
  }

  /**
   * Search for users by SNS
   * @param {Object} options                         - search parameters
   * @param {string} options.surname                 - employee surname prefix
   * @param {string} options.name                    - employee name prefix
   * @param {number} options.page_size               - search results page size
   * @param {number} [options.cursor]                - search cursor
   * @param {UserModel.UserFilter} [options.filter]        - search filter by staff property
   * @return {Promise<UserModel[]>}         promise with found UserModel array or error
   */
  static async search(options) {
    options.surname = options.surname || ''
    options.name = options.name || ''

    if (options.cursor === undefined) {
      //First search with counting all results
      const sha = LuaLoader.getScriptSha('staff/search-count.lua')
      if (!sha) { throw new Error(`'staff/search-count.lua' script is not present in db`) }

      let start = 0
      options.cursor = 0
      let count = 0
      const found = []
      for (;;) {
        const ret = await new Promise((resolve, reject) => {
          if (options.filter) {
            db.evalsha(sha, 5, options.surname, options.name, start, this.SEARCH_CHUNK_SIZE, options.page_size - found.length,
                       options.filter.staff_property_name, options.filter.staff_property_value, (err, res) => {
                if (err) { return reject(new Error(`Error executing counting script: ${err}`)) }
                resolve(res)
            })
          } else {
            db.evalsha(sha, 5, options.surname, options.name, start, this.SEARCH_CHUNK_SIZE,
                       options.page_size - found.length, (err, res) => {
                if (err) { return reject(new Error(`Error executing counting script: ${err}`)) }
                resolve(res)
            })
          }
        })

        start = ret[0]
        if (start === 0) { break } // no staff left to count

        count += ret[1]
        if (ret[2] !== 0)  { options.cursor = ret[2] }

        for (let i = 3; i < ret.length; ++i) {
          found.push(ret[i])
        }
      }

      log.verbose(`Search by "${options.surname} ${options.name}", filter: ${JSON.stringify(options.filter)} count: ${count}, first results count: ${found.length}`)

      return {
        count,
        cursor: count == found.length ? 0 : options.cursor,
        staff: found.length ? await this.readList(found) : []
      }
    }

    // Next search results
    const sha = LuaLoader.getScriptSha('staff/search.lua')
    if (!sha) { throw new Error(`'staff/search.lua' script is not present in db`) }

    const found = []
    for(;;) {
      const ret = await new Promise((resolve, reject) => {
        if (options.filter) {
          db.evalsha(sha, 5, options.surname, options.name, options.cursor, this.SEARCH_CHUNK_SIZE, options.page_size - found.length,
                     options.filter.staff_property_name, options.filter.staff_property_value, (err, res) => {
            if (err) { return reject(new Error(`Error executing staff search script: ${err}`)) }
            resolve(res)
          })
        } else {
          db.evalsha(sha, 5, options.surname, options.name, options.cursor, this.SEARCH_CHUNK_SIZE,
                     options.page_size - found.length, (err, res) => {
            if (err) { return reject(new Error(`Error executing staff search script: ${err}`)) }
            resolve(res)
          })
        }
      })

      options.cursor = ret[0]
      for (let i = 1; i < ret.length; ++i) {
        found.push(ret[i])
      }

      if (options.cursor === 0 || found.length === options.page_size) { break }
    }

    return {
      cursor: options.cursor,
      staff: found.length ? await this.readStaffData(found.map(uuid => `staff:${uuid}`)) : []
    }
  }

  /**
   * Read user data from db for list of staff UUIDs
   * @private
   * @param  {string[]} staff - list of staff:<UUID> keys
   * @return {Promise<UserModel[]>}       promise with array of UserModels or error
   */
  static async readStaffData(staff) {
    const read = await Util.readModels(db, staff, this, 'employee')

    const promises = read.map(employee => {
      return employee.onRead().then(() => { return employee })
    })

    return Promise.all(promises)
  }

  /**
   *
   */
  static getLastAccess(user_uuid) {
    return new Promise((resolve, reject) => {
      db.hgetall(`token:${user_uuid}:apb`,(err, res) => {
        if (err) {
          reject(new Error(`Error reading last access for user: ${err.message}`)) }
        else {
          resolve(res)
        }
      })
    })
  }

  /**
   * Creates new user from db data. StaffParameters can have cards array
   * or multiple fields with keys card:<UUID>. In second case, card fields
   * converted to cards array
   * Converts attached cards ({@link CardModel}) to cards codes array
   * @param {UserModel.StaffParameters} data - db data with key value pairs describing user
   */
  constructor(data) {
    /**
     * Raw user data
     * @type {UserModel.StaffParameters}
     * @private
     */
    this.data_ = {}

    /**
     * Flag, indicating that data (not token) is modified
     * @type {boolean}
     */
    this.dataModified_ = false

    /**
     * Underlying access token
     * @type {AccessTokenModel}
     */
    this.token_ = null

    delete data.image_hash
    delete data.biometry
    this.data_ = data

    this.token_ = new AccessTokenModel({
      uuid: data.uuid,
      access_point: data.access_point,
      access_profiles: data.access_profiles,
      cards: data.cards,
      pin: data.pin,
      banned: data.banned,
      car_number: data.car_number,
      code: data.code
    })
    delete this.data_.access_point
    delete this.data_.access_profiles
    delete this.data_.cards
    delete this.data_.pin
    delete this.data_.banned
    delete this.data_.car_number
    delete this.data_.code

    Object.keys(this.data_).forEach(key => {
      const prop = props[this.constructor.TYPE][key]
      if (prop && prop.type === 'integer') {
        this.data_[key] = Number.parseInt(this.data_[key], 10)
      }
    })

    this.data_.second_name = this.data_.second_name || ''
  }

  /**
   * Set data replication revision
   * @param {number|string} revision - employee revision
   * @returns {Promise} empty promise on success
   */
  setRevision(revision) {
    return this.token_.setRevision(revision)
  }

  /**
   * Read access profile from db
   * @return {Promise} empty promise
   */
  async readAccessToken() {
    this.token_ = await Util.readModel(
      db,
      `token:${this.uuid}`,
      AccessTokenModel,
      'access token'
    )
  }

  /**
   * Read user image hash if exists
   * @return {Promise} image hash or empty string
   */
  async readImageHash() {
    return new Promise((resolve, reject) => {
      db.hget('image:' + this.uuid, 'hash', (err, res) => {
        if (err) {
          return reject(new Error(`Error reading image hash: ${err}`))
        }
        resolve((this.data_.image_hash = res || ''))
      })
    })
  }

  /**
   * @type {string}
   * @readonly
   */
  get uuid() {
    return this.data_.uuid
  }
  /** @type {string} */
  get name() {
    return this.data_.name
  }
  /** @type {string} */
  get full_name() {
    return `${this.data_.surname} ${this.data_.name} ${this.data_.second_name}`
  }
  /** @type {boolean} */
  get data_modified() {
    return this.dataModified_
  }
  /** @type {boolean} */
  get token_modified() {
    return this.token_.modified
  }
  /** @type {number|string|undefined} */
  get rev_id() {
    return this.token_.rev_id
  }
  /** @type {string[]} */
  get cards() {
    return this.token.cards
  }

  /** @type {boolean} @param {boolean} value */
  set banned(value) {
    this.token.banned = value
  }

  /**
   * Access token
   * @type {AccessTokenModel}
   * @see AccessTokenModel
   */
  get token() {
    return this.token_
  }

  /*
  * Get user profiles
   * @return {string[]} - access uuids
   */
  static getUserProfiles(userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`token:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${userUuid} profiles: ${err}`))
        }
        const result = []
        for (const key in res){
          if(key.includes('access_profile')){
            result.push(res[key])
          }
        }

        resolve(result)
      })
    })
  }

  static detachUserProfile(uuid, profileUuid, timerUuid){
    const multi = db.multi()
    const tokenKey = `token:${uuid}`
    const profileKey = `access_profile:${profileUuid}`
    const userProfileKey = `access_profile:${profileUuid}:user:${uuid}`

    if(this.timers[uuid]){
      this.timers[uuid].delete(timerUuid)
    }

    multi.hdel(tokenKey, profileKey)
    multi.del(userProfileKey)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err){
          reject(err)
        }
        resolve()
      })
    })
  }

  static clearTimers(uuid){
    if (!this.timers[uuid]) return

    this.timers[uuid].forEach(timer =>{
      clearTimeout(timer)
    })
    delete this.timers[uuid]
  }

  static async createProfileExpire(profileUuid, uuid){
    const profileOpt = await AccessProfileModel.readUserAccessProfile(profileUuid, uuid)
    if(!profileOpt || !profileOpt.to || profileOpt.to === 'UNLIMITED') {
      return
    }
    const expireTime = +profileOpt.to - Date.now()
    // If expire more then 3 minutes
    if (expireTime > 3 * 60 * 1000) {
      return
    }

    const timerUuid = genUuid()
    const timer = setTimeout(() => { this.detachUserProfile(uuid, profileUuid, timerUuid) }, expireTime)

    const userTimers = this.timers[uuid]
    if(!userTimers){
      this.timers[uuid] = new Map()
    }

    this.timers[uuid].set(timerUuid, timer)
  }

  static async checkUserProfilesExpire(){
    let id = 0
    for (;;) {
      const users = await this.readPage(id, this.SEARCH_CHUNK_SIZE)

      for (let i = 0; i < users.length ; i++) {
        const userUuid = users[i].uuid
        this.updateProfilesExpire(userUuid)
      }

      if(!users.length) {
        break
      }
      id++
    }
  }

  static async updateProfilesExpire(uuid){
    this.clearTimers(uuid)
    const profiles = await this.getUserProfiles(uuid)
    for (const profile of profiles){
      await this.createProfileExpire(profile, uuid)
    }
  }

  /**
   * Create new user in database. Returns error if user already exists
   * @returns {Promise<UserModel>} promise with this or error
   */
  create() {
    this.data_.surname = capFirst(this.data_.surname)
    this.data_.name = capFirst(this.data_.name)
    this.data_.second_name = capFirst(this.data_.second_name)

    return new Promise((resolve, reject) => {
      const scriptName = `${this.constructor.TYPE}/create.lua`
      const sha = LuaLoader.getScriptSha(scriptName)
      if (sha) {
        const dataStr = JSON.stringify(this.data_)
        const tokenStr = JSON.stringify(this.token_.json())
        db.evalsha(sha, 3, this.uuid, this.constructor.TYPE, this.constructor.LIST_KEY, dataStr, tokenStr, (err, res) => {
          if (err) { reject(new Error(`Error creating user ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              replicator.replicate(scriptName, [this.uuid, this.constructor.TYPE, this.constructor.LIST_KEY], [ dataStr, tokenStr])
                .catch(err => log.error(`Error sending '${scriptName}' command for replication: ${err.message}`))
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(409, `User ${this.uuid} already exists`))
          }
        })
      } else {
        reject(new Error(`'${scriptName}' sha1 was not found`))
      }
    })
  }

  /**
   * Check for existence id db
   * @returns {Promise<boolean>} promise with yes/no or error
   */
  exists() {
    return Promise((resolve, reject) => {
      db.exists(`staff:${this.uuid}`, (err, result) => {
        if (err) {
          reject(new Error(`Error checking employee for existence in db: ${err}`))
        } else {
          resolve(result === 1)
        }
      })
    })
  }

  /**
   * Update user with data
   * @param  {UserModel.StaffParameters} data - employee data
   * @returns {Promise} empty promise or error
   */
  async update(data) {
    const update = new this.constructor(data)

    update.data_.surname = capFirst(update.data_.surname)
    update.data_.name = capFirst(update.data_.name)
    update.data_.second_name = capFirst(update.data_.second_name)

    return new Promise((resolve, reject) => {
      const scriptName = `${this.constructor.TYPE}/update.lua`
      const sha = LuaLoader.getScriptSha(scriptName)
      if (sha) {
        update.token_.rev_id = this.token_.rev_id + 1
        const tokenCardsStr = JSON.stringify(this.token_.cards)
        const tokenProfilesStr = JSON.stringify(this.token_.access_profiles)
        const updateStr = JSON.stringify(update.data_)
        const tokenStr = JSON.stringify(update.token_.json())

        db.evalsha(sha, 3, this.uuid, this.constructor.TYPE, this.constructor.LIST_KEY, tokenCardsStr, updateStr, tokenStr, tokenProfilesStr, (err, res) => {
          if (err) { reject(new Error(`Error updating employee ${this.uuid}: ${err}`)); return }
          if (res) {
            if (res === 'ok') {
              this.token_.update(update.token_)
              // Check data was modified
              this.dataModified_ = Object.keys(update.data_).some(key => update.data_[key] !== this.data_[key])
              // Replicate
              replicator.replicate(scriptName, [this.uuid, this.constructor.TYPE, this.constructor.LIST_KEY], [tokenCardsStr, updateStr, tokenStr, tokenProfilesStr])
                .catch(err => log.error(`Error sending '${scriptName}' for replication: ${err.message}`))
              // Return success
              resolve()
            } else {
              reject(new RequestError(400, res[1]))
            }
          } else {
            reject(new RequestError(404, `Employee ${this.uuid} does not exists`))
          }
        })
      } else {
        reject(new Error(`'${scriptName}' sha1 was not found`))
      }
    })
  }

  /**
   * Delete user from database
   * @returns {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      const scriptName = `${this.constructor.TYPE}/delete.lua`
      const sha = LuaLoader.getScriptSha(scriptName)
      if (sha) {
        db.evalsha(sha, 3, this.uuid, this.constructor.TYPE, this.constructor.LIST_KEY,  (err, res) => {
          if (err) { reject(new Error(`Error deleting employee ${this.uuid}: ${err}`)); return }
          if (res) {
            replicator.replicate(scriptName, [this.uuid, this.constructor.TYPE, this.constructor.LIST_KEY], [])
              .catch(err => log.error(`Error sending '${scriptName}' command for replication: ${err.message}`))
            resolve()
          } else {
            reject(new RequestError(404, `Employee ${this.uuid} does not exist exists`))
          }
        })
      } else {
        reject(new Error(`'${scriptName}' sha1 was not found`))
      }
    })
  }

  /**
   * Read additional user data
   * @returns {Promise}
   */
  onRead() {
    return this.readAccessToken()
      .then(() => this.readImageHash())
      .then(() => {
        return new Promise((resolve, reject) => {
          db.hgetall(`token:bio:${this.uuid}`, (err, res) => {
            if (err) { reject(new Error(`Error reading Biometry from db: ${err}`)); return }
            if (!res) { this.data_.biometry = {}; resolve(); return }

            delete res.rev_id
            delete res.uuid
            const card_code = res.card_code
            delete res.card_code

            this.data_.biometry = { card_code, models: Object.keys(res) }

            resolve()
          })
        })
      })
  }

  /**
   * Get JSON representation of user
   * @returns {UserModel.StaffParameters} user in JSON representation
   */
  json() {
    const ret = {}

    Object.keys(this.data_).forEach(key => {
      ret[key] = this.data_[key]
    })

    const token = this.token_.json()
    Object.keys(token).forEach(key => {
      ret[key] = token[key]
    })

    delete ret.rev_id

    return ret
  }
}

module.exports = UserModel