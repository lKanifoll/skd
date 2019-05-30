/**
 * Access point model implementation model
 * @module models/access-point
 * @see AccessPointModel
 */

'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import Util from '../util'
import AuthService from '../services/auth'
import SingleAccessPoint from '../components/access-point/single-access-point'
import DoubleAccessPoint from '../components/access-point/double-access-point'
import TurnstileAccessPoint from '../components/access-point/turnstile-access-point'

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

   static get TYPES_NAMES() {
     return [
       { type: 'double', name: 'Двухпроходная' },
       { type: 'single', name: 'Однопроходная' },
       { type: 'turnstile', name: 'Турникет' }
     ]
   }

  /**
   * Get all access points
   * @return {Promise<AccessPointModel[]>} promise with array of access points or error
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => {
        resolve(data.map(point => new AccessPointModel(point)))
      })
      .catch(err => reject(err))
    })
  }

  /**
   * Get access point by UUID
   * @param  {string} uuid
   * @return {Promise<AccessPointModel>}      promise with access point model or error
   */
  static loadById(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/access_points/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => resolve(new AccessPointModel(data)))
      .catch(err => reject(err))
    })
  }

  /**
   * Create new access point instance
   * @param {AccessPointModel.AccessPointParams} data - access point internal data
   */
  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      type: 'double',
      name: '',
      privilege: 1,
      side_a_reader: '',
      side_b_reader: '',
      side_a_terra: '',
      side_b_terra: '',
      side_a_apb: false,
      side_b_apb: false,
      devices: []
    }
  }

  get VIEW_CLASS() {
    switch (this.type) {
      case 'single': return SingleAccessPoint
      case 'double': return DoubleAccessPoint
      case 'turnstile': return TurnstileAccessPoint
      default: return DoubleAccessPoint
    }
  }

  /**
   * @type {string}
   * @readonly
   */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get type() { return this.data_.type }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {integer} */
  get privilege() { return this.data_.privilege }

  /** @type {string} */
  get readerA() { return this.data_.side_a_reader }

  /** @type {string} */
  get readerB() { return this.data_.side_b_reader }

  /** @type {string} */
  get terraA() { return this.data_.side_a_terra }

  /** @type {string} */
  get terraB() { return this.data_.side_b_terra }

  /** @type {boolean} */
  get apbA() { return this.data_.side_a_apb }

  /** @type {boolean} */
  get apbB() { return this.data_.side_b_apb }

  /** @type {string[]} */
  get tags() {
    let tags = []
    if (!this.data_.side_a_terra && !this.data_.side_b_terra && !this.data_.terra) {
      tags = ['без тэга']
    } else {
      if (this.data_.side_a_terra) { tags.push(this.data_.side_a_terra) }
      if (this.data_.side_b_terra) { tags.push(this.data_.side_b_terra) }
      if (this.data_.terra) { tags.push(this.data_.terra) }
    }

    return tags
  }

  /** @type {string[]} */
  get devices() { return this.data_.devices }

  /** @type {string} */
  set type(value) { return this.data_.type = value }

  /** @type {string} */
  set name(value)  { this.data_.name = value }

  /** @type {nubmer} */
  set privilege(value) { this.data_.privilege = value }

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

  /** @type {boolean} */
  set apbA(value) { this.data_.side_a_apb = value }

  /** @type {boolean} */
  set apbB(value) { this.data_.side_b_apb = value }

  set devices(value) { this.data_.devices = value }

  /**
   * Save access point data on server
   * @return {Promise} empty promise or error
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/access_points/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  /**
   * Create new access point on server
   * @return {Promise} empty promise or error
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/access_points`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Delete access point on server
   * @return {Promise} empty promise or error
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/access_points/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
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
