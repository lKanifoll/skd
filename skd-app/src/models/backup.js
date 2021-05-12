import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../utils/util'

class BackupModel {
  static getCalculation(options) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/backup/calculation',
        data: options,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static getMaxPackSize() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/backup/pack_size',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static notify(type) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/backup/notify/${type}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static getPack(id, options = {}) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/backup/pack/${id}`,
        data: options,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static getImagePack(id) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/backup/image_pack/${id}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static postPack(pack, options) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/backup/pack?${m.buildQueryString(options)}`,
        data: pack,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }
}

export default BackupModel
