import { v1 as genUuid } from 'uuid'
import BasicModel from './basic-model'

class BiometryModel extends BasicModel {
  static get API_PATH() { return '/api/v1/biometry' }

  constructor(data) {
    super(data)

    this.data_ = data || {
      uuid: genUuid(),
      name: '',
      ip: '',
      type: '',
      identification_method: '',
      subdevice: '',
    }
  }

  set name(value) { this.data_.name = value }

  set ip(value) { this.data_.ip = value }

  set type(value) { this.data_.type = value }

  set identification_method(value) { this.data_.identification_method = value }

  set subdevice(value) { this.data_.subdevice = value }

  get uuid() { return this.data_.uuid }

  get name() { return this.data_.name }

  get ip() { return this.data_.ip }

  get type() { return this.data_.type }

  get identification_method() { return this.data_.identification_method }

  get subdevice() { return this.data_.subdevice }
}

export default BiometryModel
