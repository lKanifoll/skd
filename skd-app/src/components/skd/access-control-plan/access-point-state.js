import m from 'mithril'
import Icon from '../../common/icon'
import AbstractAccessPointModel from '../../../models/access-point/abstract-access-point'

const STATE_RU_NAMES = {
  _ERROR: 'Ошибка',
  NORMAL: 'На дежурстве',
  GUARDED: 'На охране',
  BLOCKED: 'Заблокировано',
  BLOCKED_SIDE_A: 'Заблокирована сторона A',
  BLOCKED_SIDE_B: 'Заблокирована сторона B',
  UNBLOCKED: 'Разблокирована'
}

const STATE_STYLES = {
  _ERROR: '.badge-danger',
  NORMAL: '.badge-secondary',
  GUARDED: '.badge-info',
  BLOCKED: '.badge-danger',
  BLOCKED_SIDE_A: '.badge-danger',
  BLOCKED_SIDE_B: '.badge-danger',
  UNBLOCKED: '.badge-success'
}
const STATE_COLORS_NAMES = {
  _ERROR: 'danger',
  NORMAL: 'secondary',
  GUARDED: 'info',
  BLOCKED: 'danger',
  BLOCKED_SIDE_A: 'danger',
  BLOCKED_SIDE_B: 'danger',
  UNBLOCKED: 'success'
}
const STATE_COLORS = {
  _ERROR: '#DC3545',
  NORMAL: '#ffc107',
  GUARDED: '#17A2B8',
  BLOCKED: '#DC3545',
  BLOCKED_SIDE_A: '#DC3545',
  BLOCKED_SIDE_B: '#DC3545',
  UNBLOCKED: '#18A800'
}
const STATE_COLORS_RGB = {
  _ERROR: [220, 53, 69],
  NORMAL: [255, 193, 7],
  GUARDED: [23, 162, 184],
  BLOCKED: [220, 53, 69],
  BLOCKED_SIDE_A: [220, 53, 69],
  BLOCKED_SIDE_B: [220, 53, 69],
  UNBLOCKED: [24, 168, 0]
}
const ACCESS_POINT_ICON_COLORS = {
  ...STATE_COLORS,
  _ERROR: '#BEBEBE'
}

// const STATE_STYLES = {
//   _ERROR: '.badge-danger',
//   NORMAL: '.badge-success',
//   GUARDED: '.badge-info',
//   BLOCKED: '.badge-secondary',
//   BLOCKED_SIDE_A: '.badge-secondary',
//   BLOCKED_SIDE_B: '.badge-secondary',
//   UNBLOCKED: '.badge-secondary'
// }
// const STATE_COLORS_NAMES = {
//   _ERROR: 'danger',
//   NORMAL: 'success',
//   GUARDED: 'info',
//   BLOCKED: 'secondary',
//   BLOCKED_SIDE_A: 'secondary',
//   BLOCKED_SIDE_B: 'secondary',
//   UNBLOCKED: 'secondary'
// }
// const STATE_COLORS = {
//   _ERROR: '#DC3545',
//   NORMAL: '#18A800',
//   GUARDED: '#17A2B8',
//   BLOCKED: '#BEBEBE',
//   BLOCKED_SIDE_A: '#BEBEBE',
//   BLOCKED_SIDE_B: '#BEBEBE',
//   UNBLOCKED: '#BEBEBE'
// }
// const STATE_COLORS_RGB = {
//   _ERROR: [220, 53, 69],
//   NORMAL: [24, 168, 0],
//   GUARDED: [23, 162, 184],
//   BLOCKED: [190, 190, 190],
//   BLOCKED_SIDE_A: [190, 190, 190],
//   BLOCKED_SIDE_B: [190, 190, 190],
//   UNBLOCKED: [190, 190, 190]
// }
// const ACCESS_POINT_ICON_COLORS = {
//   ...STATE_COLORS,
//   _ERROR: '#BEBEBE'
// }

const STATE_PRIORITY = {
  _ERROR: 1,
  NORMAL: 2,
  GUARDED: 3,
  BLOCKED: 4,
  BLOCKED_SIDE_A: 5,
  BLOCKED_SIDE_B: 6,
  UNBLOCKED: 7
}

const STATE_ICON_NAME = {
  _ERROR: 'attention',
  NORMAL: 'check',
  GUARDED: 'shield',
  BLOCKED: 'lock',
  BLOCKED_SIDE_A: 'lock-a',
  BLOCKED_SIDE_B: 'lock-b',
  UNBLOCKED: 'unlock'
}

const ACCESS_POINT_ICON_NAME = {
  double: 'door-outline',
  single: 'door-one-way-outline',
  turnstile: 'turnstile-outline',
  turnstile_with_card_box: 'turnstile-card-box-outline',
  mantrap: 'mantrap-outline',
  barrier: 'barrier-outline'
}

const ACCESS_POINT_NESTED_ICON = {
  _ERROR: (params = {}) => m(Icon, { name: 'attention-bordered', size: 'Small', ...params }),
  GUARDED: (params = {}) => m(Icon, { name: 'shield', size: 'Small', ...params }),
  BLOCKED: (params = {}) => m(Icon, { name: 'lock-bordered', size: 'Small', ...params }),
  BLOCKED_SIDE_A: (params = {}) => m(Icon, { name: 'lock-a-bordered', size: 'Small', ...params }),
  BLOCKED_SIDE_B: (params = {}) => m(Icon, { name: 'lock-b-bordered', size: 'Small', ...params }),
}

const S_ACCESS_POINTS_TYPES = new Set(AbstractAccessPointModel.TYPES_NAMES.map(obj => obj.type))

const S_STATE_NAMES = new Set(['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED', '_ERROR'])
const STATE_NAMES = [...S_STATE_NAMES]

const STATE_NAMES_BY_PRIORITY = STATE_NAMES.sort((a, b) => {
  const aPriority = STATE_PRIORITY[a]
  const bPriority = STATE_PRIORITY[b]

  if (aPriority && bPriority) {
    return aPriority - bPriority
  }

  return 0
})

const NON_EDITABLE_STATE_NAMES = ['_ERROR']

class AccessPointState {
  static checkState(state) {
    if (!S_STATE_NAMES.has(state)) {
      throw new Error(`There is no state "${state}"`)
    }
  }

  static getRuName(state) {
    this.checkState(state)
    return STATE_RU_NAMES[state]
  }

  static getStyleClass(state) {
    this.checkState(state)
    return STATE_STYLES[state]
  }

  static getColorName(state) {
    this.checkState(state)
    return STATE_COLORS_NAMES[state]
  }

  static getColorNames() {
    return { ...STATE_COLORS_NAMES }
  }

  static getColor(state) {
    this.checkState(state)
    return ACCESS_POINT_ICON_COLORS[state]
  }

  static getStateColor(state) {
    this.checkState(state)
    return STATE_COLORS[state]
  }

  static getStateColorRGB(state) {
    this.checkState(state)
    return STATE_COLORS_RGB[state]
  }

  static getPriority(state) {
    this.checkState(state)
    return STATE_PRIORITY[state]
  }

  static getStateIconName(state) {
    this.checkState(state)
    return STATE_ICON_NAME[state]
  }

  static getStateIcon(state, params) {
    this.checkState(state)
    return m(Icon, {
      name: this.getStateIconName(state),
      color: this.getStateColor(state),
      ...params
    })
  }

  static checkPointType(pointType) {
    if (!S_ACCESS_POINTS_TYPES.has(pointType)) {
      throw new Error(`There is no access point with type "${pointType}"`)
    }
  }

  static getIconName(pointType) {
    this.checkPointType(pointType)
    return ACCESS_POINT_ICON_NAME[pointType]
  }

  static getIcon(pointType, state, params = {}) {
    let nested = ACCESS_POINT_NESTED_ICON[state]

    if (nested) { nested = nested() }

    return m(Icon, {
      name: this.getIconName(pointType),
      color: this.getColor(state),
      nested,
      ...params
    })
  }

  static getIconByName(name, state, params = {}) {
    return m(Icon, {
      name,
      color: this.getColor(state),
      ...params
    })
  }

  static getStateNames() {
    return STATE_NAMES
  }

  static getEditableStateNames() {
    return STATE_NAMES.filter(name => NON_EDITABLE_STATE_NAMES.every(nonEditableName => name !== nonEditableName))
  }

  static getStateNamesByPriority() {
    return STATE_NAMES_BY_PRIORITY
  }

  constructor() {
    this.NORMAL = new Set()
    this.BLOCKED = new Set()
    this.BLOCKED_SIDE_A = new Set()
    this.BLOCKED_SIDE_B = new Set()
    this.UNBLOCKED = new Set()
    this.GUARDED = new Set()
    this._ERROR = new Set()
  }

  get names() {
    return STATE_NAMES_BY_PRIORITY.filter(name => this[name].size > 0)
  }
}

export default AccessPointState
