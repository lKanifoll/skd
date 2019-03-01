'use strict'

export default class SubdeviceModel {
  constructor(data, device) {
    this.data_ = data
    this.device_ = device
  }

  get data() { return this.data_ }

  get id() { return `${this.device_.uuid}:${this.data_.address}` }
  get type() { return this.data_.type }
  get name() { return this.data_.name }
  get address() { return this.data_.address }
  get access_point() { return this.data_.access_point }
  get description() { return `${this.device_.name} -> ${this.data_.name} (адрес ${this.data_.address})` }

  set name(value) { this.data_.name = value }
  set access_point(value) { this.data_.access_point = value }
}
