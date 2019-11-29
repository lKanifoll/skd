/**
 * Image model implementation module
 * @module modules/image
 * @see ImageModel
 */

'use strict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'

/**
 * @class ImageModel implements image model implementation
 * @alias ImageModel
 */
class ImageModel {

  /**
   * @typedef ImageModel.ImageParameters
   * @type {object}
   * @property {string} uuid - image UUID
   * @property {string} image_data - base64 encoded jpeg image
   */

  /**
   * Load image data from backend
   * @param  {string} uuid - image UUID
   * @return {Promise<ImageModel>}      promise with ImageModel instance
   */
  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/images/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(image => {
          resolve(new ImageModel(image))
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  /**
   * Create new ImageModel instance from data
   * @param {object} data - image parameters
   */
  constructor(data) {
    this.data_ = data
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get image_data() { return this.data_.image_data }

  /**
   * Add new image on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/images',
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Update image data
   * @return {Promise} empty promise
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/images/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Delete image from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/images/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }
}

export default ImageModel
