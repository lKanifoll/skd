'use strict'
import AbstractAccessPoint from './abstract-access-point'

class TurnstileAccessPoint extends AbstractAccessPoint {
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
  get side_a_lock() { return this.data_.side_a_lock }
  /** @type {string} */
  get side_b_lock() { return this.data_.side_b_lock }
  /** @type {string} */
  get sie_a_open_sensor() { return this.data_.sie_a_open_sensor }
  /** @type {string} */
  get sie_b_open_sensor() { return this.data_.sie_b_open_sensor }

  /** @type {string} */
  set side_a_reader(value) { this.data_.side_a_reader = value }
  /** @type {string} */
  set side_b_reader(value) { this.data_.side_b_reader = value }
  /** @type {string} */
  set side_a_terra(value) { this.data_.side_a_terra = value }
  /** @type {string} */
  set side_b_terra(value) { this.data_.side_b_terra = value }
  /** @type {string} */
  set side_a_lock(value) { this.data_.side_a_lock = value }
  /** @type {string} */
  set side_b_lock(value) { this.data_.side_b_lock = value }
  /** @type {string} */
  set sie_a_open_sensor(value) { this.data_.sie_a_open_sensor = value }
  /** @type {string} */
  set sie_b_open_sensor(value) { this.data_.sie_b_open_sensor = value }
}

export default TurnstileAccessPoint
