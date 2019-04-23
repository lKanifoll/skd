'use strict'
import m from 'mithril'
import uuid from 'uuid/v1'
import AuthService from '../services/auth'

let loadedStaff = []

/**
 * @class StaffModel represents staff
 * @alias StaffModel
 */
class StaffModel {

  /**
   * Add employee to currently loaded staff list
   * @param {StaffModel} employee - loaded employee
   */
  static addToLoaded(employee) {
    const found = loadedStaff.find((item, idx) => {
      if (item.uuid === employee.uuid) {
         loadedStaff[idx] = employee
         return true
       } else { return false }
    })
    if (!found) {
      loadedStaff.push(employee)
    }
  }

  /**
   * Load employee from server by UUID and add it to loaded list
   * @param  {string} uuid - employee UUID
   * @return {Promise<StaffModel>}      Promise with loaded employee or error
   */
  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/staff/${uuid}`,
        timeout: 600000,
        headers: { 'Authorization': `Bearer ${AuthService.token}` }
      })
        .then(data => {
          const employee = new StaffModel(data)
          StaffModel.addToLoaded(employee)
          resolve(employee)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load all staff from server and update loaded list
   * @return {Promise<array<StaffModel>>} Promise with staff array or error
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/staff',
        timeout: 600000,
        headers: { 'Authorization': `Bearer ${AuthService.token}` }
      })
      .then(data => {
        loadedStaff = []
        data.forEach(person => {
          loadedStaff.push(new StaffModel(person))
        })
        resolve(loadedStaff)
      })
      .catch(err => {
        reject(new Error(`Error loading stuff: ${err.message}`))
      })
    })
  }

  /**
   * Search for staff matching the pattern: surname*name*second_name*
   * @param  {object} options - search parameters
   * @return {array<StaffModel>}         array of found employees
   */
  static search(options) {
    if (!(options.surname || options.name || options.second_name)) {
      return StaffModel.loadAll()
    }
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/staff',
        timeout: 600000,
        data: options,
        extract: xhr => { return { status: xhr.status, body: xhr.responseText } },
        headers: { 'Authorization': `Bearer ${AuthService.token}` }
      })
      .then(res => {
        if (res.status === 200 ) {
          const data = JSON.parse(res.body)
          loadedStaff = []
          data.forEach(employee => {
            loadedStaff.push(new StaffModel(employee))
          })
          resolve(loadedStaff)
        } else {
          alert(`${res.body}`)
          let message = 'Unknown error'
          if (res.body.message) {
            message = res.body.message
          }
          reject(new Error(`Error searching for staff: ${message}`))
        }
      })
      .catch(err => {
        reject(new Error(`Error making search request: ${JSON.parse(err.message).message}`))
      })
    })
  }

  /**
   * Get currently loaded staff
   * @return {array<StaffModel>} loaded staff list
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
   * Constructs new employee from server data
   * @param {object} data - employee description
   */
  constructor(data) {
    this.checked_ = false

    if (!data) {
      this.data_ = {
        uuid: uuid(),
        name: null,
        second_name: null,
        surname: null,
        access_profile: '',
        access_point: '',
        cards: []
      }
    } else {
      this.data_ = data
    }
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
  get access_profile() { return this.data_.access_profile }
  /** @type {string} */
  get access_point() { return this.data_.access_point }
  /**
   * @type {CardModel[]}
   * @see CardModel
   */
  get cards() { return this.data_.cards }
  /** @type {boolean} */
  get checked() { return this.checked_ }

  /** @type {string} */
  set uuid(newValue) { this.data_.uuid = newValue }
  /** @type {string} */
  set name(newValue) { this.data_.name = newValue }
  /** @type {string} */
  set second_name(newValue) { this.data_.second_name = newValue }
  /** @type {string} */
  set surname(newValue) { this.data_.surname = newValue }
  /** @type {string} */
  set full_name(newFullName) { [this.data_.surname, this.data_.second_name, this.data_.name] = newFullName.split(' ') }
  /** @type {string} */
  set access_profile(newProfile) { this.data_.access_profile = newProfile }
  /** @type {string} */
  set access_point(value) { this.data_.access_point = value }
  /** @type {boolean} */
  set checked(value) { this.checked_ = value }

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
   * @param {string|number} value - property value
   */
  setProperty(name, value) {
    this.data_[name] = value
  }

  /**
   * Delete property
   * @param  {string} name - property name
   */
  deleteProperty(name) {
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
        url: '/api/v1/staff',
        useBody: true,
        timeout: 600000,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` }
      }).then(() => {
        StaffModel.addToLoaded(this)
        resolve()
      }).catch(err => {
        reject(err)
      })
    })
  }

  /**
   * Save employee data to server
   * @return {Promise} Empty promise or error
   */
  save() {
    return new Promise((resolve, reject) => {
      return m.request({
        method: 'PUT',
        url: `/api/v1/staff/${this.uuid}`,
        timeout: 600000,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` }
      }).then(() => resolve()).catch(err => reject(err))
    })
  }

  /**
   * Delete employee from server
   * @return {Promise} empty promise or error
   */
  delete() {
    loadedStaff = loadedStaff.filter(employee => employee.uuid !== this.uuid)
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/staff/${this.uuid}`,
        timeout: 600000,
        headers: { 'Authorization': `Bearer ${AuthService.token}` }
      }).then(() => resolve()).catch(err => reject(err))
    })
  }

  /**
   * Add card to employee
   * @param {CardModel} card
   * @see CardModel
   */
  addCard(card) {
    this.data_.cards.push(card.code)
    card.user_uuid = this.uuid
  }

  /**
   * Remove card from user
   * @param  {CardModel} card - card to remove
   */
  removeCard(card) {
    this.data_.cards = this.data_.cards.filter(code => { return code !== card.code })
    card.user_uuid = ''
  }

  /**
   * Check if user has specified card
   * @param  {CardModel}  code - card to check
   * @return {Boolean}      has or not
   */
  hasCard(code) {
    if (this.data_.cards.find(card => { return card === code })) {
      return true
    } else {
      return false
    }
  }
}

export default StaffModel
