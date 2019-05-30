'use strict'
import AbstractAccessPointModel from './abstract-access-point'

class DoubleAccessPointModel extends AbstractAccessPointModel {
  constructor(data) {
    super(data)
  }

  /** @type {string} */
  get side_a_reader() { return this.data_.side_a_reader }
  /** @type {string} */
  get side_b_reader() { return this.data_.side_b_reader }
  /** @type {string} */
  get side_a_terra() { return this.data_.side_a_terra }
  /** @type {string} */
  get side_b_terra() { return this.data_.side_b_terra }
  /** @type {string} */
  get lock() { return this.data_.lock }
  /** @type {string} */
  get open_sensor() { return this.data_.open_sensor }

  /** @type {string} */
  set side_a_reader(value) { this.data_.side_a_reader = value }
  /** @type {string} */
  set side_b_reader(value) { this.data_.side_b_reader = value }
  /** @type {string} */
  set side_a_terra(value) { this.data_.side_a_terra = value }
  /** @type {string} */
  set side_b_terra(value) { this.data_.side_b_terra = value }
  /** @type {string} */
  set lock(value) { this.data_.lock = value }
  /** @type {string} */
  set open_sensor(value) { this.data_.open_sensor = value }
}

export default DoubleAccessPointModel
