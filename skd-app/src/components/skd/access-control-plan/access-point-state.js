import m from 'mithril'
import Icon from '../../common/icon'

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
  NORMAL: 'secondary',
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

const STATE_ICON = {
  _ERROR: '',
  NORMAL: color => m(Icon, { name: 'door-outline', color }),
  GUARDED: '',
  BLOCKED: '',
  BLOCKED_SIDE_A: '',
  BLOCKED_SIDE_B: '',
  UNBLOCKED: ''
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

  static getIcon(value) {
    return STATE_ICON[value]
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
