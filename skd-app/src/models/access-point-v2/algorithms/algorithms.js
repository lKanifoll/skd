import single from './single'
import double from './double'
import lift from './lift'
import mantrap from './mantrap'
import barrier from './barrier'
import turnstile from './turnstile'
import turnstile_with_card_box from './turnstile-with-card-box'

class AccessPointAlgorithms {
  constructor() {
    this.single = single
    this.double = double
    this.lift = lift
    this.mantrap = mantrap
    this.barrier = barrier
    this.turnstile = turnstile
    this.turnstile_with_card_box = turnstile_with_card_box
  }
}

export default new AccessPointAlgorithms()
