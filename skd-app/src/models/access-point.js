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

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get readerA() { return this.data_.side_a_reader }
  get readerB() { return this.data_.side_b_reader }
  get terraA() { return this.data_.side_a_terra }
  get terraB() { return this.data_.side_b_terra }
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

  save() {
    return m.request({ method: 'PUT', url: `/v1/access_points/${this.uuid}`, data: this.data_ })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  create() {
    return m.request({ method: 'POST', url: `/v1/access_points`, data: this.data_ })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  delete() {
    return m.request({ method: 'DELETE', url: `/v1/access_points/${this.uuid}` })
      .then(() => { return Promise.resolve() })
      .catch(err => { return Promise.reject(new Error(`${err}`)) })
  }

  addDevice(uuid) {
    if (!this.data_.devices.find(item => { return item === uuid })) {
      this.data_.devices.push(uuid)
    }
  }
}
