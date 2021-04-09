/**
 * OsdpLineBackupModel model module
 * @module models/osdp-lines-update
 * @see OsdpLineBackupModel
 */

import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../utils/util'

class OsdpLineBackupModel {
  /**
   * Load all OSDP lines backup from server
   * @return {Promise<OsdpLinesBackup[Model]>} array of backup properties
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/osdp_lines_backup',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          resolve(data.backupers.map(prop => new this(prop)))
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  static saveAll(modelsArr) {
    const data = []

    modelsArr.forEach(model => {
      const data_ = JSON.parse(JSON.stringify(model.data_))
      if (!data_.controller) { return }
      if (!data_.line_1.controller || !data_.line_1.line) { delete data_.line_1 }
      if (!data_.line_2.controller || !data_.line_2.line) { delete data_.line_2 }
      if (!data_.line_1 && !data_.line_2) { return }
      data.push(data_)
    })

    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: '/api/v1/osdp_lines_backup',
        data: {
          backupers: data
        },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor,
      })
        .then(() => resolve())
        .catch(err => { reject(err) })
    })
  }

  static deleteAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: '/api/v1/osdp_lines_backup',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor,
      })
        .then(res => { resolve(res) })
        .catch(err => { reject(err) })
    })
  }

  constructor(data) {
    this.data_ = data
      ? {
        controller: data.controller,
        line_1: data.line_1,
        line_2: data.line_2
      }
      : {
        controller: '',
        line_1: {
          controller: '',
          line: null,
        },
        line_2: {
          controller: '',
          line: null
        }
      }
  }

  /** @type {string} */
  get controller() { return this.data_.controller }

  get line_1() { return this.data_.line_1 }

  get line_2() { return this.data_.line_2 }

  set controller(value) { this.data_.controller = value }

  set line_1(value) { this.data_.line_1 = value }

  set line_2(value) { this.data_.line_2 = value }
}

export default OsdpLineBackupModel
