import m from 'mithril'
import Util from '../../utils/util'
import AuthService from '../../services/auth'

class R3ConfigModel {
  static load() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/r3/config',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => resolve(res.map(config => new R3ConfigModel(config))))
        .catch(err => reject(err))
    })
  }

  /**
   * Save R3 MS1 configuration
   * @param  {R3ConfigModel[]} configs - R3 configuration models
   * @return {Promise} empty promise
   */
  static save(configs) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: '/api/v1/r3/config',
        data: configs.map(config => config.data_),
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(resolve)
        .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data || {
      controller: '',
      configuration: {}
    }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }

  /** @type {object} */
  get configuration() { return this.data_.configuration }

  // Setters

  /** @type {string} */
  set controller(value) { this.data_.controller = value }

  /** @type {object} */
  set configuration(value) { this.data_.configuration = value }
}

export default R3ConfigModel
