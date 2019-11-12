import { AccessPointModel } from './access-point'

class SingleAccessPointModel extends AccessPointModel {
  get reader(): string { return this.data_.reader || '' }
}

export default SingleAccessPointModel
