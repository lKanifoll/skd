/**
 * SkdModuleModel represents the SKD Module data
 * @class SkdModuleModel
 * @extends BasicModel
 * @alias SkdModuleModel
 * @see BasicModel
 */
import m from 'mithril'
import BasicModel from './basic-model'
import AuthService from '../services/auth'
import Util from '../utils/util'

class SkdModuleModel extends BasicModel {
  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/skd_modules' }

  /**
   * Create new SkdModuleModel instance
   * @param {object} data - SKD Module data
   */
  constructor(data) {
    super(data)
    this.data_ = data || {}
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get access_point_type() { return this.data_.access_point_type }

  /** @type {string} */
  get version() { return this.data_.version }

  /** @type {object[]} */
  get access_point() { return this.data_.access_point }

  /** @type {object[]} */
  get additional_parameters() { return this.data_.access_point.schema.properties.additional_params_list.items }

  /** @type {string} */
  get module_description() { return this.data_.description || 'Нет описания' }

  /**
   * Get table data
   * @return {Promise<SkdModuleModel[]>} - array of skd modules
   */
  static async fetchAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: this.API_PATH,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          resolve(res.map(module => new this(module)))
        })
        .catch(err => { reject(err) })
    })
  }

  static uploadModule(module) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: this.API_PATH,
        data: { module },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static deleteModule(id) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `${this.API_PATH}/${id}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }
}

export default SkdModuleModel
