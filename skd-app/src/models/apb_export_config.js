'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import AuthService from '../services/auth'
import Util from '../util'

class ApbExportConfigModel {

  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/apb_export_configs',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(configs => resolve(configs.map(config => new ApbExportConfigModel(config))))
      .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data || {
      uuid: genUuid(),
      period: 'day',
      outer_zones: [],
      inner_zones: [],
      staff_filter: []
    }
  }

  get uuid() { return this.data_.uuid }
  get period() { return this.data_.period }
  get outer_zones() { return this.data_.outer_zones }
  get inner_zones() { return this.data_.inner_zones }
  get staff_filter() { return this.data_.staff_filter }

  /**
   * Create new apb export configuration on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/apb_export/configs',
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }
}

export default ApbExportConfigModel
