/**
 * User model module
 * @module models/user
 * @see UserModel
 * @see StaffPropertyModel
 * @see CardModel
 * @see AccessPointModel
 * @see AccessProfileModel
 */

import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../services/auth'
import Util from '../utils/util'
import CardModel from './card'

let loadedStaff = []

function capFirst(string) {
  if (!string) { return string }
  return string.charAt(0).toLocaleUpperCase() + string.slice(1).toLocaleLowerCase()
}

/**
 * @class UserModel represents users
 * @alias UserModel
 */
class UserModel {
  /**
   * Add employee to currently loaded staff list
   * @param {UserModel} employee - loaded employee
   */
  static addToLoaded(employee) {
    const found = loadedStaff.find((item, idx) => {
      if (item.uuid === employee.uuid) {
        loadedStaff[idx] = employee
        return true
      }

      return false
    })
    if (!found) {
      loadedStaff.push(employee)
    }
  }

  /**
   * Loading/searching page size
   * @type {number}
   */
  static get PAGE_SIZE() { return 15 }

  static get TYPE() { return 'staff' }

  /**
   * Count user count
   * @return {Promise<number>} promise with user count
   */
  static count(filter) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}/count`,
        data: filter ? { filter } : undefined,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => resolve(res.count))
        .catch(err => reject(err))
    })
  }

  /**
   * Load employee from server by UUID and add it to loaded list
   * @param  {string} uuid - employee UUID
   * @return {Promise<UserModel>}      Promise with loaded employee or error
   */
  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}/${uuid}`,
        timeout: 600000,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(new this(data)))
        .catch(err => reject(err))
    })
  }

  /**
   * Load staff page from server
   * @return {Promise<UserModel[]>} Promise with staff array or error
   */
  static loadPage(page, set_page_size = UserModel.PAGE_SIZE) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}`,
        timeout: 600000,
        data: { page, page_size: set_page_size },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data.map(employee => new this(employee))))
        .catch(err => reject(err))
    })
  }

  /**
   * Load sorted user by page from server
   * @return {Promise<UserModel[]>} Promise with user array or error
   */
  static loadSortedPage(page, direction, columnName, set_page_size = UserModel.PAGE_SIZE) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}/sort`,
        timeout: 600000,
        data: {
          direction, page, page_size: set_page_size, column_name: columnName
        },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(data.map(user => new this(user))))
        .catch(err => reject(err))
    })
  }

  /**
   * Search for staff matching the pattern: surname*name*second_name*
   * @param  {object} options - search parameters
   * @param  {number} set_page_size
   * @return {Promise<UserModel[]>}         array of found employees
   */
  static search(options, set_page_size = UserModel.PAGE_SIZE) {
    const query = {
      surname: options.surname,
      page_size: set_page_size
    }
    if (options.name) { query.name = options.name }
    if (options.cursor) { query.cursor = options.cursor }
    if (options.filter) { query.filter = options.filter }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}/search`,
        timeout: 600000,
        data: query,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          res.staff = res.staff.map(employee => new this(employee))
          resolve(res)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Multisearch for staff with one or two filters
   * @param  {object} options - search parameters
   * @param  {number} set_page_size
   * @return {Promise<UserModel[]>}         array of found employees
   */
  static multiSearch(options, set_page_size = UserModel.PAGE_SIZE) {
    const query = {
      surname: options.surname,
      page_size: set_page_size
    }
    if (options.name) { query.name = options.name }
    if (options.cursor) { query.cursor = options.cursor }
    if (options.filter) { query.filter = options.filter }
    if (options.direction) { query.direction = options.direction }
    if (options.columnName) { query.column_name = options.columnName }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}/multisearch`,
        timeout: 600000,
        data: query,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          res[this.TYPE] = res[this.TYPE].map(user => new this(user))
          resolve(res)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Get currently loaded staff
   * @return {array<UserModel>} loaded staff list
   */
  static getLoaded() {
    return loadedStaff
  }

  /**
   * Clear staff cache
   */
  static clearLoaded() {
    loadedStaff = []
  }

  /**
   * get readers in use array
   */
  static getBiometryReadersInUse() {
    return new Promise((resolve, reject) => m.request({
      method: 'GET',
      url: '/api/v1/staff/biometry/status',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(res => {
      resolve(res.readers_in_use)
    })
      .catch(err => reject(err)))
  }

  /**
   * Constructs new employee from server data
   * @param {object} data - employee description
   */
  constructor(data) {
    this.checked_ = false
    this.deleted_ = false

    this.data_ = data || {
      uuid: genUuid(),
      name: null,
      second_name: '',
      surname: null,
      access_profiles: [],
      access_point: '',
      cards: [],
      pin: '',
      biometry: {
        models: []
      }
    }

    this.data_.surname = capFirst(this.data_.surname)
    this.data_.name = capFirst(this.data_.name)
    this.data_.second_name = capFirst(this.data_.second_name)
    this.data_.pin = this.data_.pin || ''

    if (!this.data_.car_number) { delete this.data_.car_number }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get second_name() { return this.data_.second_name }

  /** @type {string} */
  get surname() { return this.data_.surname }

  /** @type {string} */
  get full_name() { return `${this.data_.surname} ${this.data_.name} ${this.data_.second_name}` }

  /** @type {string} */
  get access_profiles() { return this.data_.access_profiles }

  /** @type {string} */
  get access_point() { return this.data_.access_point }

  /** @type {string[]} */
  get cards() { return this.data_.cards }

  /** @type {boolean} */
  get checked() { return this.checked_ && !this.deleted_ }

  /** @type {boolean} */
  get deleted() { return this.deleted_ }

  /** @type {string} */
  get pin() { return this.data_.pin }

  /** @type {string} */
  get href() { return `/employee/${this.uuid}` }

  /** @type {boolean} */
  get banned() { return this.data_.banned }

  /** @type {string} */
  get car_number() { return this.data_.car_number }

  /** @type {object} */
  get biometry() { return this.data_.biometry }

  /** @type {string} */
  get biometry_card_code() { return this.data_.biometry.card_code }

  /** @type {array} */
  get biometry_models() { return this.data_.biometry.models || [] }

  // Setters
  /** @type {string[]} */
  set company(value) { this.data_.company = value }

  /** @type {string[]} */
  set date(value) { this.data_.date = value }

  /** @type {string} */
  set uuid(newValue) { this.data_.uuid = newValue }

  /** @type {string} */
  set name(newValue) { this.data_.name = capFirst(newValue) }

  /** @type {string} */
  set second_name(newValue) { this.data_.second_name = capFirst(newValue) || '' }

  /** @type {string} */
  set surname(newValue) { this.data_.surname = capFirst(newValue) }

  /** @type {string} */
  set full_name(newFullName) { [this.data_.surname, this.data_.name, this.data_.second_name] = newFullName.split(' ') }

  /** @type {string} */
  set access_profiles(newProfiles) { this.data_.access_profiles = newProfiles }

  /** @type {string} */
  set access_point(value) { this.data_.access_point = value }

  /** @type {boolean} */
  set checked(value) { this.checked_ = value }

  /** @type {string} */
  set pin(value) { this.data_.pin = value }

  /** @type {boolean} */
  set banned(value) { this.data_.banned = !!value }

  /** @type {string} */
  set car_number(value) {
    if (!value) { delete this.data_.car_number } else {
      this.data_.car_number = value
    }
  }

  /** @type {string} */
  set biometry_card_code(value) { if (value) { this.data_.biometry.card_code = value } else { delete this.data_.biometry.card_code } }

  /** @type {array} */
  set biometry_models(value) { this.data_.biometry.models = [value] }

  /**
   * Get staff property (one of properties defined by user)
   * @param  {string} name - property name (id)
   * @return {string|number|undefined}      proprety value if defined
   */
  getProperty(name) {
    return this.data_[name]
  }

  /**
   * Set staff property (one of properties defined by user)
   * @param {string} name         - property name
   * @param {string|number|undefined} value - property value
   */
  setProperty(name, value) {
    if (name === 'surname' || name === 'name' || name === 'second_name') {
      value = capFirst(value)
    }

    this.data_[name] = value
  }

  createBiometry(biometryUuid, cardCode) {
    const data = {
      user_uuid: this.data_.uuid,
      biometry_uuid: biometryUuid
    }
    if (cardCode) data.card_code = cardCode

    return new Promise((resolve, reject) => m.request({
      method: 'POST',
      url: '/api/v1/staff/biometry',
      data,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => resolve())
      .catch(err => reject(err)))
  }

  deleteBiometry(readerModel) {
    return new Promise((resolve, reject) => m.request({
      method: 'DELETE',
      url: `/api/v1/staff/${this.data_.uuid}/biometry${readerModel ? `/${readerModel}` : ''}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => resolve())
      .catch(err => reject(err)))
  }

  changeBiometryCardCode(cardCode) {
    return new Promise((resolve, reject) => m.request({
      method: 'POST',
      url: `/api/v1/staff/${this.data_.uuid}/biometry_card/${cardCode}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => resolve())
      .catch(err => reject(err)))
  }

  deleteBiometryCardCode() {
    return new Promise((resolve, reject) => m.request({
      method: 'DELETE',
      url: `/api/v1/staff/${this.data_.uuid}/biometry_card`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => resolve())
      .catch(err => reject(err)))
  }

  /**
   * Check if employee has specified property
   * @param  {string}  name - property name
   * @return {Boolean}      has or not
   */
  hasProperty(name) {
    return name in this.data_
  }

  /**
   * Delete property
   * @param  {string} name - property name
   */
  deleteProperty(name) {
    // if (name === 'second_name') { this.data_.second_name = '' } else { delete this.data_[name] }
    delete this.data_[name]
  }

  /**
   * Create new employee on server
   * @return {Promise} Empty promise or error
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/${this.constructor.TYPE}`,
        useBody: true,
        timeout: 600000,
        data: this.data_,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(() => {
        this.data_.surname = capFirst(this.data_.surname)
        this.data_.name = capFirst(this.data_.name)
        this.data_.second_name = capFirst(this.data_.second_name)
        this.deleted_ = false
        resolve()
      }).catch(err => reject(err))
    })
  }

  /**
   * Save employee data to server
   * @return {Promise} Empty promise or error
   */
  save() {
    return new Promise((resolve, reject) => m.request({
      method: 'PUT',
      url: `/api/v1/${this.constructor.TYPE}/${this.uuid}`,
      data: this.data_,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => {
      this.data_.surname = capFirst(this.data_.surname)
      this.data_.name = capFirst(this.data_.name)
      this.data_.second_name = capFirst(this.data_.second_name)
      resolve()
    }).catch(err => reject(err)))
  }

  /**
   * Delete employee from server
   * @return {Promise} empty promise or error
   */
  delete() {
    if (this.deleted_) { return Promise.resolve() }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/${this.constructor.TYPE}/${this.uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(() => { this.deleted_ = true; this.checked_ = false; resolve() }).catch(err => reject(err))
    })
  }

  /**
   * Add card to employee
   * @param {string} card code
   * @param {CardModel} card
   * @see CardModel
   */
  addCard(card) {
    if (typeof card === 'string') {
      this.data_.cards.push(card)
    } else if (card instanceof CardModel) {
      this.data_.cards.push(card.code)
      card.user_uuid = this.uuid
    }
  }

  /**
   * Remove card from user
   * @param  {CardModel} card - card to remove
   */
  removeCard(card) {
    if (typeof card === 'string') {
      this.data_.cards = this.data_.cards.filter(code => code !== card)
    } else {
      this.data_.cards = this.data_.cards.filter(code => code !== card.code)
      card.user_uuid = ''
    }
  }

  /**
   * Check if user has specified card
   * @param  {CardModel}  code - card to check
   * @return {Boolean}      has or not
   */
  hasCard(code) {
    return !!this.data_.cards.find(card => (card === code))
  }

  /**
   * JSON representation of employee data
   * @return {object} - employee as JSON
   */
  json() { return this.data_ }
}

export default UserModel
