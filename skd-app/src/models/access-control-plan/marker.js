import genUuid from 'uuid/v1'

class MarkerModel {
  constructor(data = {}) {
    this.data_ = {
      uuid: data.uuid || genUuid(),
      x: data.x || 0,
      y: data.y || 0,
      diameter: data.diameter || 10,
      pointUuid: data.pointUuid || ''
    }
  }

  get uuid() { return this.data_.uuid }

  get x() { return this.data_.x }

  get y() { return this.data_.y }

  get diameter() { return this.data_.diameter }

  get pointUuid() { return this.data_.pointUuid }

  set x(value) { this.data_.x = value }

  set y(value) { this.data_.y = value }

  set diameter(value) { this.data_.diameter = value }

  set pointUuid(value) { this.data_.pointUuid = value }
}

export default MarkerModel
