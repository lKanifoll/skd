'use strict'
import m from 'mithril'
import SubdeviceModel from './subdevice'

export default class DeviceModel {
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/devices',
        extract: xhr => { return { status: xhr.status, body: JSON.parse(xhr.responseText) } }
      })
        .then(res => {
          resolve(res.body.map(device => { return new DeviceModel(device) }))
        })
        .catch(err => {
          reject(new Error(`Error loading devices: ${err}`))
        })
    })
  }

  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/devices/${uuid}`
      })
        .then(data => { resolve(new DeviceModel(data)) })
        .catch(err => reject(err))
    })
  }

  constructor(data) {
    this.data_ = data
    this.subdevices_ = []
    this.modifyed_ = false
    if (data.subdevices) {
      this.subdevices_ = data.subdevices.map(subdev => new SubdeviceModel(subdev, this))
      this.subdevices_.sort((a, b) => {
        if (a.address > b.address) { return 1 }
        if (a.address < b.address) { return -1 }
        return 0
      })
      delete this.data_.subdevices
    }
  }

  get uuid() { return this.data_.uuid }
  get controller() { return this.data_.controller }
  get address() { return this.data_.address }
  get name() { return this.data_.name }
  get description() { return `${this.data_.name} ${this.data_.address}`}
  get subdevices() { return this.subdevices_ }
  get vendor() { return this.data_.vendor }
  get modifyed() { return this.modifyed_ }

  set name(value) { this.data_.name = value }
  set modifyed(value) { this.modifyed_ = !!value }

  save() {
    this.data_.subdevices = this.subdevices_.map(subdev => subdev.data)

    return m.request({ method: 'PUT', url: `/api/v1/devices/${this.uuid}`, data: this.data_ })
      .then(() => {
        delete this.data_.subdevices
        return Promise.resolve()
      })
      .catch(err => {
        delete this.data_.subdevices
        return Promise.reject(new Error(`Error saving device ${this.name} data: ${err}`))
      })
  }

  delete() {
    return new Promise((resolve, reject) => {
      m.request({ method: 'DELETE', url: `/api/v1/devices/${this.uuid}` })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  reload() {
    return DeviceModel.load(this.uuid).then(model => {
      this.data_ = model.data_
      this.subdevices_ = model.subdevices_
      this.modifyed_ = false
    })
  }
}
