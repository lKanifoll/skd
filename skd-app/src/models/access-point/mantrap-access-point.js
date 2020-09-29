'use strict'
import TurnstileAccessPointModel from './turnstile-access-point'

class MantrapAccessPoint extends TurnstileAccessPointModel {
    constructor(data) {
      super(data)
      if (!data) {
        this.data_.type = 'mantrap'
        this.human_type_ = 'Шлюз'
        this.data_.side_inner_reader = ''
        this.data_.side_inner_identification_method = this.data_.side_inner_identification_method || 'card'
      }
    }
    
  /** @type {string} */
  get side_inner_reader() { return this.data_.side_inner_reader }


    /** @type {string} */
    set side_inner_reader(value) { this.data_.side_inner_reader = value }
}

export default MantrapAccessPoint
