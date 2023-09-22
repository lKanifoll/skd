const BarrierAccessPointSchema = require('./barrier-access-point')
const DoubleAccessPointSchema = require('./double-access-point')
const LiftAccessPointSchema = require('./lift-access-point')
const MantrapAccessPointSchema = require('./mantrap-access-point')
const SingleAccessPointSchema = require('./single-access-point')
const TurnstileAccessPointSchema = require('./turnstile-access-point')
const TurnstileWithCardBoxAccessPointSchema = require('./turnstile-with-card-box-access-point')

module.exports = {
  single: {
    name: 'Односторонняя',
    type: 'single',
    schemas: SingleAccessPointSchema.getSchema()
  },
  double: {
    name: 'Двусторонняя',
    type: 'double',
    schemas: DoubleAccessPointSchema.getSchema()
  },
  turnstile: {
    name: 'Турникет',
    type: 'turnstile',
    schemas: TurnstileAccessPointSchema.getSchema()
  },
  turnstile_with_card_box: {
    name: 'Турникет с картоприемником',
    type: 'turnstile_with_card_box',
    schemas: TurnstileWithCardBoxAccessPointSchema.getSchema()
  },
  lift: {
    name: 'Лифт',
    type: 'lift',
    schemas: LiftAccessPointSchema.getSchema()
  },
  mantrap: {
    name: 'Шлюз',
    type: 'mantrap',
    schemas: MantrapAccessPointSchema.getSchema()
  },
  barrier: {
    name: 'Шлагбаум',
    type: 'barrier',
    schemas: BarrierAccessPointSchema.getSchema()
  }
}