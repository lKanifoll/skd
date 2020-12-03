import m from 'mithril'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import R3ConnectionModel from './r3-connection'

class R3IntegrationModel {
  static load() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/r3/integration',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(new R3IntegrationModel(data)))
        .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data
    this.data_.connections = this.data_.connections.map(conn => new R3ConnectionModel(conn))
  }

  /** @types {string} */
  get state() { return this.data_.state }

  /** @types {string} */
  get connections() { return this.data_.connections }

  // Setters

  /** @types {string} */
  set state(value) { this.data_.state = value }

  save() {
    const data = {
      ...this.data_,
      connections: this.data_.connections.map(conn => conn.data_)
    }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: '/api/v1/r3/integration',
        data,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }
}

export default R3IntegrationModel
