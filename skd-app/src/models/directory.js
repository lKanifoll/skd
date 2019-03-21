'use strict'
import m from 'mithril'

export default class DirectoryModel {
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/directories'
      })
        .then(dirs => {
          resolve(dirs.map(dir => new DirectoryModel(dir)))
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  static load(name) {
    m.request({
      method: 'GET',
      url: `/api/v1/directories/${name}`
    })
      .then(dir => {
        resolve(new DirectoryModel(dir))
      })
      .catch(err => {
        reject(err)
      })
  }

  constructor(data) {
    if (data) {
      this.data_ = data
      if (this.value_type === 'integer') {
        this.values = this.values.map(value => parseInt(value))
      }
    } else {
      this.data_ = {
        name: '',
        value_type: 'string',
        values: []
      }
    }
  }

  /** @type {String} */
  get name() { return this.data_.name }

  /** @type {String} */
  get value_type() { return this.data_.value_type }

  /** @type {String[]|Number[]} */
  get values() { return this.data_.values }

  /** @type {String} */
  set name(value) { this.data_.name = value }

  /** @type {String[]|Number[]} */
  set values(value) { this.data_.values = value }

  /** @type {String} */
  set value_type(value) { this.data_.value_type = value }

  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/directories',
        data: this.data_
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/directories/${this.name}`
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

}
