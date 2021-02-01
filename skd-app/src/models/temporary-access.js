import BasicModel from './basic-model'

class TemporaryAccessModel extends BasicModel {
  static get API_PATH() { return '/api/v1/temporary_access' }
}

export default TemporaryAccessModel
