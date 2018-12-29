/**
 * Access point model
 * @module models/access-point
 */

'use strict'
import m from 'mithril'
import uuid from 'uuid/v1'

/**
 * Calss AccessPointModel represents access point
 * @alias AccessPointModel
 */
export default class AccessPointModel {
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
    return m.request({ method: 'GET', url: '/v1/access_points' })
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
   * Create new access point instance
   * @param {AccessPointModel.AccessPointParams} data - access point internal data
   */
  constructor(data) {
    if (data) {
      this.data_ = data
      this.tags_ = []
      if (!data.side_a_terra && !data.side_b_terra) {
        this.tags_ = ['без тэга']
      } else {
        if (data.side_a_terra) { this.tags_.push(data.side_a_terra) }
        if (data.side_b_terra) { this.tags_.push(data.side_b_terra) }
      }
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
      this.tags_ = []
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
  get terraA() { return this.data_.side_a_terra }
  get terraB() { return this.data_.side_b_terra }

  get tags() { return this.tags_ }

  /** @type {string[]} */
  get devices() { return this.data_.devices }

  set name(value)  { this.data_.name = value }
  set readerA(uuid) {
    if (uuid === this.data_.side_b_reader) {
      this.data_.side_b_reader = ''
    }
    this.data_.side_a_reader = uuid
  }
  set readerB(uuid) {
    if (uuid === this.data_.side_a_reader) {
      this.data_.side_a_reader = ''
    }
    this.data_.side_b_reader = uuid
  }
  set terraA(name) { this.data_.side_a_terra = name }
  set terraB(name) { this.data_.side_b_terra = name }

  /**
   * Save access point data on server
   * @return {Promise} empty promise or error
   */
  save() {
    return m.request({ method: 'PUT', url: `/v1/access_points/${this.uuid}`, data: this.data_ })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  /**
   * Create new access point on server
   * @return {Promise} empty promise or error
   */
  create() {
    return m.request({ method: 'POST', url: `/v1/access_points`, data: this.data_ })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  /**
   * Delete access point on server
   * @return {Promise} empty promise or error
   */
  delete() {
    return m.request({ method: 'DELETE', url: `/v1/access_points/${this.uuid}` })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  /**
   * Attach non-reader device to access point
   * @param {string} uuid - device UUID
   */
  attachDevice(uuid) {
    if (!this.data_.devices.find(item => { return item === uuid })) {
      this.data_.devices.push(uuid)
    }
  }

  /**
   * Detach device from access point
   * @param  {string} uuid - device UUID
   */
  detachDevice(uuid) {
    this.data_.devices = this.data_.devices.filter(device => { return device !== uuid })
  }
}
