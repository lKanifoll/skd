'use strict'
import AbstractAccessPointModel from './abstract-access-point'

class SingleAccessPointModel extends AbstractAccessPointModel {
  constructor(data) {
    super(data)
    if (!data) {
      this.data_.type = 'single'
      this.reader = ''
      this.button = ''
      this.lock = ''
      this.open_sensor = ''
      this.terra = ''
    }

    this.tags_ = this.terra ? [this.terra] : []
  }

  /** @type {string} */
  get terra() { return this.data_.terra }
  /** @type {string} */
  get reader() { return this.data_.reader }
  /** @type {string} */
  get button() { return this.data_.button }
  /** @type {string} */
  get lock() { return this.data_.lock }
  /** @type {string} */
  get open_sensor() { return this.data_.open_sensor }
  /** @type {string} */
  get migration_path() { return `${this.terra} -> ${this.terra}` }

  /** @type {string} */
  set terra(value) { this.data_.terra = value }
  /** @type {string} */
  set reader(value) { this.data_.reader = value }
  /** @type {string} */
  set button(value) { this.data_.button = value }
  /** @type {string} */
  set lock(value) { this.data_.lock = value }
  /** @type {string} */
  set open_sensor(value) { this.data_.open_sensor = value }
}

export default SingleAccessPointModel
