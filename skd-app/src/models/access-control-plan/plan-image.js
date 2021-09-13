/**
 * Image model implementation module
 * @module modules/image
 * @see PlanImageModel
 * @see BasicModel
 */

import BasicModel from '../basic-model'

/**
 * @class PlanImageModel implements image model implementation
 * @extends BasicModel
 * @alias PlanImageModel
 */
class PlanImageModel extends BasicModel {
  /**
   * @typedef PlanImageModel.ImageParameters
   * @type {object}
   * @property {string} uuid - image UUID (equals to access-control-plan uuid)
   * @property {string} image_data - base64 encoded jpeg image
   */

  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() {
    return '/api/v1/plan_images'
  }

  static load(uuid) {
    return super.load(uuid)
      .catch(err => {
        if (err.status === 404) {
          console.info(`There is no plan image for ${uuid}`)
        } else { throw err }
      })
  }

  /** @type {string} */
  get uuid() {
    return this.data_.uuid
  }

  /** @type {string} */
  get image_data() {
    return this.data_.image_data
  }

  /** @type {string} */
  set image_data(value) {
    this.data_.image_data = value
  }
}

export default PlanImageModel
