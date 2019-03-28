'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

const valueTypes = ['string', 'integer', 'directory_entry']

export default class StaffPropertyModel {
  static get SUPPORTED_TYPES() { return valueTypes }

  static typeName(type) {
    switch (type) {
      case 'string': return 'текст'
      case 'integer': return 'целое число'
      case 'directory_entry': return 'справочник'
      default: return ''
    }
  }

  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/staff_properties'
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

  static createNew(props) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/staff_properties',
        data: props.map(prop => prop.data_)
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

  constructor(data) {
    this.data_ = data || {
      name: '',
      display_name: '',
      type: 'string',
      required: false
    }

    this.modified_ = false
    this.serverName_ = false
    this.id_ = genUuid()
  }

  get id() { return this.id_ }

  get name () { return this.data_.name }

  get type() { return this.data_.type }

  get default() { return this.data_.default }

  get display_name() { return this.data_.display_name }

  get required() { return this.data_.required }

  get value_directory() { return this.data_.value_directory }

  get name_valid() { return (typeof this.name === 'string') && (this.name !== '') }

  get display_name_valid() { return typeof this.display_name === 'string' && this.display_name !== '' }

  get modified() { return this.modified_ }


  set name(value) { this.data_.name = value; this.modified_ = true }

  set display_name(value) { this.data_.display_name = value; this.modified_ = true }

  set type(value) {
    this.data_.type = value
    if (this.type !== 'directory_entry') {
      delete this.data_.value_directory
    }
    this.modified_ = true
  }

  set required(value) { this.data_.required = value; this.modified_ = true }

  set value_directory(value) { this.data_.value_directory = value; this.modified_ = true }

  delete() {
    return new Promise((resolve, reject) => {
      m.request({ method: 'DELETE', url: `/api/v1/staff_properties/${this.name}` })
        .then(() => { resolve() })
        .catch(err => { reject(err) })
    })
  }

  save() {
    const name = this.serverName_ || this.name
    return new Promise((resolve, reject) => {
      m.request({ method: 'PUT', url: `/api/v1/staff_properties/${name}`, data: this.data_ })
        .then(() => { this.serverName_ = this.name; resolve() })
        .catch(err => { reject(err) })
    })
  }
}
