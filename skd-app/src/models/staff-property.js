'use strict'
import m from 'mithril'

const valueTypes = ['string', 'integer', 'directory_entry']

export default class StaffPropertyModel {
  static get SUPPORTED_TYPES() { return valueTypes }

  static typeName(type) {
    switch (type) {
      case 'string': return 'строка'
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
          resolve(data.map(prop => new StaffPropertyModel(prop)))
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
  }

  get name () { return this.data_.name }

  get type() { return this.data_.type }

  get default() { return this.data_.default }

  get display_name() { return this.data_.display_name }

  get required() { return this.data_.required }

  get value_directory() { return this.data_.value_directory }


  set name(value) { this.data_.name = value }

  set display_name(value) { this.data_.display_name = value }

  set type(value) {
    this.data_.type = value
    if (this.type !== 'directory_entry') {
      delete this.data_.value_directory
    }
  }

  set required(value) { this.data_.required = value }

  set value_directory(value) { this.data_.value_directory = value }
}
