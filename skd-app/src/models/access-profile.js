'use strict'
import m from 'mithril'

export default class AccessProfileModel {
  static loadAll() {
    return m.request({ method: 'GET', url: '/v1/access_profiles' })
      .then(data => {
        const ret = []
        data.forEach(profile => { ret.push(new AccessProfileModel(profile)) })
        return Promise.resolve(ret)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error getting access profiles: ${err}`))
      })
  }

  constructor(data) {
    this.data_ = data
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get access_points() { return this.data_.access_points }
}
