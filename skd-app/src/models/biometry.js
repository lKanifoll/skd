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
}

export default BiometryModel
