/**
 * Basic model module
 * @module models/basic-model
 * @see BasicModel
 */

'use strict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'
import { v1 as genUuid } from 'uuid'

/**
 * @class BasicModel represents basic server data model
 * @details Inheritants should reimplement API_APTH method
 * @alias BasicModel
 */
class BasicModel {

  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/basic_models' }

  /**
   * Load data from subpath
   * @param  {string} subpath - subpath starting with '/'
   * @return {Promise<object|object[]>}         promise with request result
   */
  static getSubpath(subpath) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: this.API_PATH + subpath,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static loadDescriptions() {
    return Promise.resolve()
  }

  /**
   * Get models count
   * @return {Promise<number>} promise with overall models count
   */
  static count() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/count`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => resolve(data.count))
      .catch(err => reject(err))
    })
  }

  /**
   * Load all models from server
   * @return {Promise<BasicModel[]>} promise with array of loaded models
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: this.API_PATH,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(models => resolve(models.map(model => new this(model))))
        .catch(err => reject(err))
    })
  }

  /**
   * Load model from server by id
   * @param  {number|string} id - model id
   * @return {Promise<BasicModel>}      loaded model or error
   */
  static load(id) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/${id}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => resolve(new this(data)))
      .catch(err => reject(err))
    })
  }

  /**
   * Create new model instance from raw parameters
   * @param {object} data - model parameters
   */
  constructor(data) {
    this.data_ = data || { uuid: genUuid() }
  }

  /** @type {string} */
  get id() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.uuid }
  /** @type {boolean} */
  get valid() { return true }

  /**
   * Create new model instance on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: this.constructor.API_PATH,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Save model update on server
   * @return {Promise} empty promise
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `${this.constructor.API_PATH}/${this.id}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Delete model from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `${this.constructor.API_PATH}/${this.id}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}

export default BasicModel
