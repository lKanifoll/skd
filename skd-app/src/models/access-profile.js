'use strict'
import m from 'mithril'
import uuid from 'uuid/v1'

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
    if (data) {
      this.data_ = data
    } else {
      this.data_ = {
        uuid: uuid(),
        name: null,
        access_points: []
      }
    }
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get access_points() { return this.data_.access_points }

  set name(value) { this.data_.name = value }

  addAccessPoint(uuid) {
    if (!this.data_.access_points.find(point => { return point === uuid })) {
      this.data_.access_points.push(uuid)
    }
  }

  create() {
    return m.request({ method: 'POST', url: '/v1/access_profiles', data: this.data_ })
      .then(() => {
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error posting access profile: ${err.message}`))
      })
  }

  delete() {
    return m.request({ method: 'DELETE', url: `/v1/access_profiles/${this.uuid}` })
      .then(() => {
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error deleting access profile: ${err}`))
      })
  }
}
