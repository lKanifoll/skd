/**
 * Abstract access point model module
 * @module models/access-point/abstract-access-point
 * @type {[type]}
 * @see AbstractAccessPointModel
 * @see SingleAccessPointModel
 * @see DoubleAccessPointModel
 * @see TurnstileAccessPointModel
 */

'use strict'
import m from 'mithril'

import genUuid from 'uuid/v1'
import Util from '../../util'
import AuthService from '../../services/auth'
import AbstractAccessPoint from '../../components/access-point/abstract-access-point'
import SingleAccessPoint from '../../components/access-point/single-access-point'
import DoubleAccessPoint from '../../components/access-point/double-access-point'
import TurnstileAccessPoint from '../../components/access-point/turnstile-access-point'
import TurnstileWithCardBoxAccessPoint from '../../components/access-point/turnstile-with-card-box-access-point'

/**
 * @class AbstractAccessPointModel represents common for any access point type implementation
 * @alias AbstractAccessPointModel
 */
class AbstractAccessPointModel {
  /**
   * @typedef AbstractAccessPointModel.AccessPointParams
   * @type {object}
   * @property {string} uuid       - access point ID
   * @property {string} type       - access point type
   * @property {string} name       - access point name
   * @property {number} privilege  - access point privilege level
   */

   static get TYPES_NAMES() {
     return [
       { type: 'double', name: 'Двусторонняя' },
       { type: 'single', name: 'Односторонняя' },
       { type: 'turnstile', name: 'Турникет' },
       { type: 'turnstile_with_card_box', name: 'Турникет с картоприёмником' }
     ]
   }

   /**
    * Get all access points
    * @return {Promise<AbstractAccessPointModel[]>} promise with array of access points or error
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
         resolve(data.map(point => new AbstractAccessPointModel(point)))
       })
       .catch(err => reject(err))
     })
   }

   /**
    * Get access point by UUID
    * @param  {string} uuid
    * @return {Promise<AbstractAccessPointModel>}      promise with access point model or error
    */
   static loadById(uuid) {
     return new Promise((resolve, reject) => {
       m.request({
         method: 'GET',
         url: `/api/v1/access_points/${uuid}`,
         headers: { 'Authorization': `Bearer ${AuthService.token}` },
         extract: Util.extractor
       })
       .then(data => resolve(new AbstractAccessPointModel(data)))
       .catch(err => reject(err))
     })
   }

  /**
   * Create new abstract access point instance
   * @param {AbstractAccessPointModel.AccessPointParams} data - access point internal data
   */
  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      privilege: 1,
      remote_button: '',
    }

    const tn = AbstractAccessPointModel.TYPES_NAMES.find(item => item.type === this.type)
    if (tn) { this.human_type_ = tn.name } else { this.human_type_ = this.data_.type }

    this.tags_ = []
    this.building_ = ''
    this.floor_ = ''
  }

  get VIEW_CLASS() {
    switch (this.type) {
      case 'single': return SingleAccessPoint
      case 'double': return DoubleAccessPoint
      case 'turnstile': return TurnstileAccessPoint
      case 'turnstile_with_card_box': return TurnstileWithCardBoxAccessPoint
      default: return AbstractAccessPoint
    }
  }

  /**
   * @type {string}
   * @readonly
   */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get type() { return this.data_.type }

  get human_type() { return this.human_type_ }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {integer} */
  get privilege() { return this.data_.privilege }

  /** @type {string} */
  get remote_button() { return this.data_.remote_button }

  /** @type {number} */
  get floor() { return this.floor_ }

  /** @type {string} */
  get building() { return this.building_ }

  /** @type{string[]} */
  get tags() { return this.tags_ }

  /** @type {string} */
  set name(value)  { this.data_.name = value }

  /** @type {nubmer} */
  set privilege(value) { this.data_.privilege = value }

  /** @type {string} */
  set remote_button(value) { this.data_.remote_button = value }

  getUsedExtParams(extParams) {
    const used = []
    Object.keys(this.data_).forEach(key => {
      const param = extParams.descriptions.find(dsc => dsc.name === key)
      if (param) {
        param.value = this.data_[key]
        used.push(param)
      }
    })

    return used
  }

  setExtParam(key, value) { this.data_[key] = value }

  removeExtParam(key) { delete this.data_[key] }

  getExtParam(key) { return this.data_[key] }

  /**
   * Save access point data on server
   * @return {Promise} empty promise or error
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/access_points/${this.type}/${this.uuid}`,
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
        url: `/api/v1/access_points/${this.type}`,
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
}

export default AbstractAccessPointModel
