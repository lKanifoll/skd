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

  constructor(data) {
    this.data_ = data || {}
  }

  /** @type {string} */
  get controller() { return this.data_.controller }

  get line_1() { return this.data_.line_1 }

  get line_2() { return this.data_.line_2 }
}

export default OsdpLineBackupModel
