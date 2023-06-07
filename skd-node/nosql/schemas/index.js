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
        schema: JSON.stringify(SingleAccessPointSchema.getSchema(), null, 2)
      }
    }
  },
  double: {
    name: 'Двусторонняя',
    type: 'double',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: JSON.stringify(DoubleAccessPointSchema.getSchema(), null, 2)
      }
    }
  },
  turnstile: {
    name: 'Турникет',
    type: 'turnstile',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: JSON.stringify(TurnstileAccessPointSchema.getSchema(), null, 2)
      }
    }
  },
  turnstile_with_card_box: {
    name: 'Турникет с картоприемником',
    type: 'turnstile_with_card_box',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: JSON.stringify(TurnstileWithCardBoxAccessPointSchema.getSchema(), null, 2)
      }
    }
  },
  lift: {
    name: 'Лифт',
    type: 'lift',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: JSON.stringify(LiftAccessPointSchema.getSchema(), null, 2)
      }
    }
  },
  mantrap: {
    name: 'Шлюз',
    type: 'mantrap',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: JSON.stringify(MantrapAccessPointSchema.getSchema(), null, 2)
      }
    }
  },
  barrier: {
    name: 'Шлагбаум',
    type: 'barrier',
    schemas: {
      default: {
        name: 'Стандартный',
        schema: JSON.stringify(BarrierAccessPointSchema.getSchema(), null, 2)
      }
    }
  }
}