/**
 * Image model implementation module
 * @module modules/image
 * @see ImageModel
 * @see BasicModel
 */

'use strict'
import BasicModel from './basic-model'

/**
 * @class ImageModel implements image model implementation
 * @extends BasicModel
 * @alias ImageModel
 */
class ImageModel extends BasicModel {

  /**
   * @typedef ImageModel.ImageParameters
   * @type {object}
   * @property {string} uuid - image UUID
   * @property {string} image_data - base64 encoded jpeg image
   */

  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/images' }

  /**
   * Create new ImageModel instance from data
   * @param {object} data - image parameters
   */
  constructor(data) {
    super(data)
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get image_data() { return this.data_.image_data }
}

export default ImageModel
