/**
 * Access point model implementation model
 * @module models/access-point
 * @see AccessPointModel
 */

'use strict'
import m from 'mithril'
import uuid from 'uuid/v1'

/**
 * Calss AccessPointModel represents access point
 * @alias AccessPointModel
 */
class AccessPointModel {
  /**
   * @typedef AccessPointModel.AccessPointParams
   * @type {object}
   * @property {string} uuid - access point ID
   * @property {string} name - access point name
   * @property {string} side_a_reader - reader on side A UUID
   * @property {string} side_b_reader - reader on side B UUID
   * @property {string} side_a_terra - territory on side A
   * @property {string} side_b_terra - territory on side B
   */

  /**
   * Get all access points
   * @return {Promise<AccessPointModel[]>} promise with array of access points or error
   */
  static loadAll() {
    return m.request({ method: 'GET', url: '/api/v1/access_points' })
      .then(data => {
        return Promise.resolve(data.map(point => {
          return new AccessPointModel(point)
        }))
      })
      .catch(err => {
        return Promise.reject(new Error(`${err}`))
      })
  }

  /**
   * Get access point by UUID
   * @param  {string} uuid
   * @return {Promise<AccessPointModel>}      promise with access point model or error
   */
  static loadById(uuid) {
    return m.request({ method: 'GET', url: `/api/v1/access_points/${uuid}` })
      .then(data => {
        return Promise.resolve(new AccessPointModel(data))
      })
      .catch(err => {
        return Promise.reject(new Error(`${err}`))
      })
  }

  /**
   * Create new access point instance
   * @param {AccessPointModel.AccessPointParams} data - access point internal data
   */
  constructor(data) {
    if (data) {
      this.data_ = data
    } else {
      this.data_ = {
        uuid: uuid(),
        name: '',
        side_a_reader: '',
        side_b_reader: '',
        side_a_terra: '',
        side_b_terra: '',
        devices: []
      }
    }
  }

  /**
   * @type {string}
   * @readonly
   */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get readerA() { return this.data_.side_a_reader }

  /** @type {string} */
  get readerB() { return this.data_.side_b_reader }

  /** @type {string} */
  get terraA() { return this.data_.side_a_terra }

  /** @type {string} */
  get terraB() { return this.data_.side_b_terra }

  /** @type {string[]} */
  get tags() {
    let tags = []
    if (!this.data_.side_a_terra && !this.data_.side_b_terra) {
      tags = ['без тэга']
    } else {
      if (this.data_.side_a_terra) { tags.push(this.data_.side_a_terra) }
      if (this.data_.side_b_terra) { tags.push(this.data_.side_b_terra) }
    }

    return tags
  }

  /** @type {string[]} */
  get devices() { return this.data_.devices }

  /** @type {string} */
  set name(value)  { this.data_.name = value }

  /** @type {string} */
  set readerA(id) {
    if (id === this.data_.side_b_reader) {
      this.data_.side_b_reader = ''
    }
    this.data_.side_a_reader = id
  }

  /** @type {string} */
  set readerB(id) {
    if (id === this.data_.side_a_reader) {
      this.data_.side_a_reader = ''
    }
    this.data_.side_b_reader = id
  }

  /** @type {string} */
  set terraA(name) { this.data_.side_a_terra = name }

  /** @type {string} */
  set terraB(name) { this.data_.side_b_terra = name }

  /**
   * Save access point data on server
   * @return {Promise} empty promise or error
   */
  save() {
    return m.request({ method: 'PUT', url: `/api/v1/access_points/${this.uuid}`, data: this.data_ })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  /**
   * Create new access point on server
   * @return {Promise} empty promise or error
   */
  create() {
    return m.request({ method: 'POST', url: `/api/v1/access_points`, data: this.data_ })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  /**
   * Delete access point on server
   * @return {Promise} empty promise or error
   */
  delete() {
    return m.request({ method: 'DELETE', url: `/api/v1/access_points/${this.uuid}` })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  /**
   * Attach non-reader device to access point
   * @param {string} id - <device UUID>:<subdevice address>
   */
  attachDevice(id) {
    if (!this.data_.devices.find(item => { return item === id })) {
      this.data_.devices.push(id)
    }
  }

  /**
   * Detach device from access point
   * @param  {string} id - <device UUID>:<subdevice address>
   */
  detachDevice(id) {
    this.data_.devices = this.data_.devices.filter(device => { return device !== id })
  }
}

export default AccessPointModel
