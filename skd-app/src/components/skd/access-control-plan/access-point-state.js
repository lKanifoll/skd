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
  NORMAL: '.badge-success',
  GUARDED: '.badge-info',
  BLOCKED: '.badge-secondary',
  BLOCKED_SIDE_A: '.badge-secondary',
  BLOCKED_SIDE_B: '.badge-secondary',
  UNBLOCKED: '.badge-secondary'
}

const STATE_COLORS_NAMES = {
  _ERROR: 'danger',
  NORMAL: 'success',
  GUARDED: 'info',
  BLOCKED: 'secondary',
  BLOCKED_SIDE_A: 'secondary',
  BLOCKED_SIDE_B: 'secondary',
  UNBLOCKED: 'secondary'
}

const STATE_COLORS = {
  _ERROR: '#BEBEBE',
  NORMAL: '#18A800',
  GUARDED: '#17A2B8',
  BLOCKED: '#BEBEBE',
  BLOCKED_SIDE_A: '#BEBEBE',
  BLOCKED_SIDE_B: '#BEBEBE',
  UNBLOCKED: '#BEBEBE'
}

const STATE_PRIORITY = {
  _ERROR: 1,
  NORMAL: 2,
  GUARDED: 3,
  BLOCKED: 4,
  BLOCKED_SIDE_A: 5,
  BLOCKED_SIDE_B: 6,
  UNBLOCKED: 7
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

const STATE_NAMES = ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED', '_ERROR']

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
  static getRuName(value) {
    return STATE_RU_NAMES[value]
  }

  static getStyleClass(value) {
    return STATE_STYLES[value]
  }

  static getColorName(value) {
    return STATE_COLORS_NAMES[value]
  }

  static getColor(value) {
    return STATE_COLORS[value]
  }

  static getStateColor(state) {
    return STATE_COLORS[state]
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
      color: this.getStateColor(state),
      nested,
      ...params
    })
  }

  static getPriority(value) {
    return STATE_PRIORITY[value]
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
    this.NORMAL = []
    this.BLOCKED = []
    this.BLOCKED_SIDE_A = []
    this.BLOCKED_SIDE_B = []
    this.UNBLOCKED = []
    this.GUARDED = []
    this._ERROR = []
  }

  get names() {
    return STATE_NAMES_BY_PRIORITY.filter(name => this[name].length > 0)
  }
}

export default AccessPointState
