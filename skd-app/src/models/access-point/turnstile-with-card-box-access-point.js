'use string'
import TurnstileAccessPoint from './turnstile-access-point'

export default class TurnstileWithCardBoxAccessPointModel extends TurnstileAccessPoint {
  constructor(data) {
    super(data)
    if (!data) {
      this.data_.type = 'turnstile_with_card_box'
      this.data_.side_a_card_box_reader = ''
      this.data_.side_b_card_box_reader = ''
      this.data_.side_a_card_box_lock = ''
      this.data_.side_b_card_box_lock = ''
    }
  }

  /** @type {string} */
  get side_a_card_box_reader() { return this.data_.side_a_card_box_reader }
  /** @type {string} */
  get side_b_card_box_reader() { return this.data_.side_b_card_box_reader }
  /** @type {string} */
  get side_a_card_box_lock() { return this.data_.side_a_card_box_lock }
  /** @type {string} */
  get side_b_card_box_lock() { return this.data_.side_b_card_box_lock }

  /** @type {string} */
  set side_a_card_box_reader(value) { this.data_.side_a_card_box_reader = value }
  /** @type {string} */
  set side_b_card_box_reader(value) { this.data_.side_b_card_box_reader = value }
  /** @type {string} */
  set side_a_card_box_lock(value) { this.data_.side_a_card_box_lock = value }
  /** @type {string} */
  set side_b_card_box_lock(value) { this.data_.side_b_card_box_lock = value }
}
