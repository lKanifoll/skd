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
    schemas: {
      default: {
        name: 'Стандартный',
        schema: SingleAccessPointSchema.getSchema()
      }
    }
  },
  double: {
    name: 'Двусторонняя',
    type: 'double',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: DoubleAccessPointSchema.getSchema()
      }
    }
  },
  turnstile: {
    name: 'Турникет',
    type: 'turnstile',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: TurnstileAccessPointSchema.getSchema()
      }
    }
  },
  turnstile_with_card_box: {
    name: 'Турникет с картоприемником',
    type: 'turnstile_with_card_box',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: TurnstileWithCardBoxAccessPointSchema.getSchema()
      }
    }
  },
  lift: {
    name: 'Лифт',
    type: 'lift',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: LiftAccessPointSchema.getSchema()
      }
    }
  },
  mantrap: {
    name: 'Шлюз',
    type: 'mantrap',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: MantrapAccessPointSchema.getSchema()
      }
    }
  },
  barrier: {
    name: 'Шлагбаум',
    type: 'barrier',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: BarrierAccessPointSchema.getSchema()
      }
    }
  }
}