'use strict'

export default class SubdeviceModel {
  constructor(data) {
    this.data_ = data
  }

  get data() { return this.data_ }

  get type() { return this.data_.type }
  get name() { return this.data_.name }
  get address() { return this.data_.address }
  get access_point() { return this.data_.access_point }

  set name(value) { this.data_.name = value }
}
