/**
 * @class R3Zone represents R3 zones
 * @alias R3Zone
 */

class R3Zone {
  constructor(data) {
    /**
     * @typedef R3Zone.Params
     * @type {object}
     * @property {number} id - zone id
     * @property {array} access_points - access point uuids array
     */
    if (!data.id) {
      throw new Error('R3 zone requires id!')
    }

    this.data_ = {
      id: data.id,
      access_points: data.access_points || []
    }
  }

  get id() {
    return this.data_.id
  }

  get access_points() {
    return this.data_.access_points
  }

  /** @param data {array} */
  set access_points(data) {
    this.data_.access_points = data
    if (this.onchange_) { this.onchange_() }
  }

  /** @param callback {function} */
  onchange(callback) {
    this.onchange_ = callback
  }

  /** @param accessPointUuid {string} */
  addAccessPoint(accessPointUuid) {
    this.data_.access_points.push(accessPointUuid)
    if (this.onchange_) { this.onchange_() }
  }

  /** @param accessPointUuid {string} */
  removeAccessPoint(accessPointUuid) {
    const accessPoints = this.data_.access_points
    const pointIndex = accessPoints.indexOf(accessPointUuid)
    // if (pointIndex < 0) { throw new Error(`Try to delete ${accessPointUuid} from ${this.id} R3 zone, but not found`) }
    if (pointIndex < 0) return
    accessPoints.splice(pointIndex, 1)
    if (this.onchange_) { this.onchange_() }
  }

  sortPoints() {
    this.data_.access_points.sort()
  }

  toJSON() {
    return JSON.parse(JSON.stringify(this.data_))
  }
}

export default R3Zone
