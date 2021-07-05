class Marker {
  constructor() {
    this.x_ = 0
    this.y_ = 0
    this.diameter_ = 10
  }

  get x() { return this.x_ }

  get y() { return this.y_ }

  get diameter() { return this.diameter_ }

  set x(value) { this.x_ = value }

  set y(value) { this.y_ = value }

  set diameter(value) { this.diameter_ = value }
}

export default Marker
