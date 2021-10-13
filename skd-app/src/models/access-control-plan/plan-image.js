/**
 * Image model implementation module
 * @module modules/image
 * @see PlanImageModel
 * @see BasicModel
 */

import m from 'mithril'
import BasicModel from '../basic-model'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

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
          // eslint-disable-next-line no-console
          console.info(`There is no plan image for ${uuid}`)
        } else { throw err }
      })
  }

  static deleteWithoutLoad(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `${this.API_PATH}/${uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => { if (err.status !== 404) { reject(err) } })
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
