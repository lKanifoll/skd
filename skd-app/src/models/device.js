'use strict'
import m from 'mithril'

export default class DeviceModel {
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({ method: 'GET', url: '/api/v1/devices', extract: xhr => { return { status: xhr.status, body: JSON.parse(xhr.responseText) } } })
        .then(res => {
          resolve(res.body.map(device => { return new DeviceModel(device) }))
        })
        .catch(err => {
          reject(new Error(`Error loading devices: ${err}`))
        })
    })
  }

  constructor(data) {
    this.data_ = data
  }

  get uuid() { return this.data_.uuid }
  get controller() { return this.data_.controller }
  get address() { return this.data_.address }
  get type() { return this.data_.type }
  get name() { return this.data_.name }
  get access_point() { return this.data_.access_point }
  get description() { return `${this.data_.name} ${this.data_.address}`}

  set name(value) { this.data_.name = value }
  set access_point(value) { this.data_.access_point = value }

  save() {
    return m.request({ method: 'PUT', url: `/api/v1/devices/${this.uuid}`, data: this.data_ })
    .then(() => { return Promise.resolve() })
    .catch(err => {
      return Promise.reject(new Error(`Error saving device ${this.name} data: ${err}`))
    })
  }

}
