class Marker {
  constructor(data) {
    this.x_ = data.x || 0
    this.y_ = data.y || 0
    this.diameter_ = data.diameter || 10
    this.pointUuid_ = data.pointUuid || ''
  }

  get x() { return this.x_ }

  get y() { return this.y_ }

  get diameter() { return this.diameter_ }

  get pointUuid() { return this.pointUuid_ }

  set x(value) { this.x_ = value }

  set y(value) { this.y_ = value }

  set diameter(value) { this.diameter_ = value }

  set pointUuid(value) { this.pointUuid_ = value }
}

export default Marker
