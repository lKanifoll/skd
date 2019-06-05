'use strict'
import AbstractAccessPointModel from './abstract-access-point'

class DoubleAccessPointModel extends AbstractAccessPointModel {
  constructor(data) {
    super(data)
    if (!data) {
      this.data_.type = 'double'
      this.side_a_reader = ''
      this.side_b_reader = ''
      this.side_a_terra = ''
      this.side_b_terra = ''
      this.side_a_apb = false
      this.side_b_apb = false
      this.lock = ''
      this.open_sensor = ''
    }

    if (this.side_a_terra) { this.tags_.push(this.side_a_terra) }
    if (this.side_b_terra) { this.tags_.push(this.side_b_terra) }
  }

  /** @type {string} */
  get side_a_reader() { return this.data_.side_a_reader }
  /** @type {string} */
  get side_b_reader() { return this.data_.side_b_reader }
  /** @type {string} */
  get side_a_terra() { return this.data_.side_a_terra }
  /** @type {string} */
  get side_b_terra() { return this.data_.side_b_terra }
  /** @type {boolean} */
  get side_a_apb() { return this.data_.side_a_apb }
  /** @type {boolean} */
  get side_b_apb() { return this.data_.side_b_apb }
  /** @type {string} */
  get lock() { return this.data_.lock }
  /** @type {string} */
  get open_sensor() { return this.data_.open_sensor }
  /** @type {string} */
  get migration_path() { return `${this.side_a_terra} -> ${this.side_b_terra}` }

  /** @type {string} */
  set side_a_reader(value) { this.data_.side_a_reader = value }
  /** @type {string} */
  set side_b_reader(value) { this.data_.side_b_reader = value }
  /** @type {string} */
  set side_a_terra(value) { this.data_.side_a_terra = value }
  /** @type {string} */
  set side_b_terra(value) { this.data_.side_b_terra = value }
  /** @type {boolean} */
  set side_a_apb(value) { this.data_.side_a_apb = value }
  /** @type {boolean} */
  set side_b_apb(value) { this.data_.side_b_apb = value }
  /** @type {string} */
  set lock(value) { this.data_.lock = value }
  /** @type {string} */
  set open_sensor(value) { this.data_.open_sensor = value }
}

export default DoubleAccessPointModel
