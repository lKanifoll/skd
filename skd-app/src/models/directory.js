/**
 * Directory model implementation module
 * @module models/directory
 * @see DirectoryModel
 */

import m from 'mithril'
import Util from '../utils/util'
import AuthService from '../services/auth'

/**
 * @class DirectoryModel represents directory model implementation
 * @alias DirectoryModel
 */
class DirectoryModel {
  /**
   * Load all directories from server
   * @return {Promise<DirectoryModel[]>} array of loaded directories
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/directories',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(dirs => {
          resolve(dirs.map(dir => {
            const model = new DirectoryModel(dir)
            model.origin_ = `/api/v1/directories/${encodeURIComponent(model.name)}`
            return model
          }))
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  /**
   * Load directory by name
   * @param  {string} name - directory name
   * @return {Promise<DirectoryModel>}      promise with loaded directory model instance
   */
  static load(name) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/directories/${encodeURIComponent(name)}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(dir => {
          const model = new DirectoryModel(dir)
          model.origin_ = `/api/v1/directories/${encodeURIComponent(model.name)}`
          resolve(model)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Create new DirectoryModel instance
   * @param {DirectoryModel.parameters} data - raw directory data
   */
  constructor(data) {
    if (data) {
      this.data_ = { ...data }
      if (this.value_type === 'integer') {
        this.values = this.values.map(value => Number.parseInt(value, 10))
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
        data: this.data_,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          this.origin_ = `/api/v1/directories/${encodeURIComponent(this.name)}`
          resolve()
        })
        .catch(err => reject(err))
    })
  }

  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: this.origin_ ? this.origin_ : `/api/v1/directories/${encodeURIComponent(this.name)}`,
        data: this.data_,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          this.origin_ = `/api/v1/directories/${encodeURIComponent(this.name)}`
          resolve()
        })
        .catch(err => reject(err))
    })
  }

  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/directories/${encodeURIComponent(this.name)}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}

export default DirectoryModel
