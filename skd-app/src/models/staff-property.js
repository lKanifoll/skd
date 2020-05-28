/**
 * Staff property model implementation module
 * @module models/staff-property
 * @see StaffPropertyModel
 */

'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../services/auth'
import Util from '../util'
import validator from 'validator'

const valueTypes = ['string', 'integer', 'directory_entry']

/**
 * @class StaffPropertyModel represents tunable staff property
 * @alias StaffPropertyModel
 */
class StaffPropertyModel {

  /**
   * Supported value types
   * @type {string[]}
   */
  static get SUPPORTED_TYPES() { return valueTypes }

  /**
   * Type name to display to user
   * @param  {string} type
   * @return {string}      human readable type name
   */
  static typeName(type) {
    switch (type) {
      case 'string': return 'текст'
      case 'integer': return 'целое число'
      case 'directory_entry': return 'справочник'
      default: return ''
    }
  }

  /**
   * Load all staff properties from server
   * @return {Promise<StaffPropertyModel[]>} array of loaded staff properties
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/staff_properties',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          resolve(data.map(prop => {
            const ret = new StaffPropertyModel(prop)
            ret.serverName_ = ret.name
            return ret
          }))
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  /**
   * Create new properties on server
   * @param  {StaffPropertyModel[]} props - properties to create
   * @return {Promise}       empty promise
   */
  static createNew(props) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/staff_properties',
        data: props.map(prop => prop.data_),
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          props.forEach(prop => {
            prop.serverName_ = prop.name
          })
          resolve()
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  /**
   * Create new property
   * @param {object} [data] - property parameters
   */
  constructor(data) {
    data = data || {}
    this.data_ = {
      name: data.name || '',
      display_name: data.display_name || '',
      type: data.type || 'string',
      required: data.required || false,
      default: data.default || false,
      show_in_search: data.show_in_search || false,
      value_directory: data.value_directory || ''
    }

    this.modified_ = false
    this.serverName_ = ''
    this.id_ = genUuid()
  }

  // Getters

  /** @type {string} */
  get id() { return this.id_ }

  /** @type {string} */
  get name () { return this.data_.name }

  /** @type {string} */
  get type() { return this.data_.type }

  /** @type {boolean} */
  get default() { return this.data_.default }

  /** @type {string} */
  get display_name() { return this.data_.display_name }

  /** @type {boolean} */
  get required() { return this.data_.required }

  /** @type {string} */
  get value_directory() { return this.data_.value_directory }

  /** @type {boolean} */
  get name_valid() { return (typeof this.name === 'string') && (this.name !== '') }

  /** @type {boolean} */
  get display_name_valid() { return (typeof this.display_name === 'string') && this.display_name !== '' }

  /** @type {boolean} */
  get show_in_search() { return this.data_.show_in_search }

  /** @type {boolean} */
  get modified() { return this.modified_ }

  // Setters

  /** @type {string} */
  set name(value) { this.data_.name = value; this.modified_ = true }

  /** @type {string} */
  set display_name(value) { this.data_.display_name = value; this.modified_ = true }

  /** @type {string} */
  set type(value) {
    this.data_.type = value
    if (this.type !== 'directory_entry') {
      delete this.data_.value_directory
    }
    this.modified_ = true
  }

  /** @type {boolean} */
  set required(value) { this.data_.required = value; this.modified_ = true }

  /** @type {boolean} */
  set value_directory(value) { this.data_.value_directory = value; this.modified_ = true }

  /** @type {boolean} */
  set show_in_search(value) { this.data_.show_in_search = value; this.modified_ = true }

  /**
   * Clone property
   * @return {StaffPropertyModel} - cloned property
   */
  clone() {
    return new StaffPropertyModel({ ...this.data_ })
  }

  /**
   * Delete property on server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/staff_properties/` + encodeURIComponent(this.name),
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => { resolve() })
        .catch(err => { reject(err) })
    })
  }

  /**
   * Save property data on server
   * @return {Promise} empty promise
   */
  save() {
    const name = this.serverName_ || this.name
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/staff_properties/` + encodeURIComponent(name),
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
       })
        .then(() => { this.serverName_ = this.name; resolve() })
        .catch(err => { reject(err) })
    })
  }
}

export default StaffPropertyModel
