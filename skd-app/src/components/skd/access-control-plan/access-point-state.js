const stateRuNames = {
  _ERROR: 'Ошибка',
  NORMAL: 'На дежурстве',
  GUARDED: 'На охране',
  BLOCKED: 'Заблокировано',
  BLOCKED_SIDE_A: 'Заблокирована сторона A',
  BLOCKED_SIDE_B: 'Заблокирована сторона B',
  UNBLOCKED: 'Разблокирована'
}

const stateStyles = {
  _ERROR: '.badge-danger',
  NORMAL: '.badge-success',
  GUARDED: '.badge-info',
  BLOCKED: '.badge-secondary',
  BLOCKED_SIDE_A: '.badge-secondary',
  BLOCKED_SIDE_B: '.badge-secondary',
  UNBLOCKED: '.badge-secondary'
}

const stateColorNames = {
  _ERROR: 'danger',
  NORMAL: 'secondary',
  GUARDED: 'info',
  BLOCKED: 'secondary',
  BLOCKED_SIDE_A: 'secondary',
  BLOCKED_SIDE_B: 'secondary',
  UNBLOCKED: 'secondary'
}

const statePriority = {
  _ERROR: 1,
  NORMAL: 2,
  GUARDED: 3,
  BLOCKED: 4,
  BLOCKED_SIDE_A: 5,
  BLOCKED_SIDE_B: 6,
  UNBLOCKED: 7
}

const stateNames = ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED', '_ERROR']

const stateNamesByPriority = stateNames.sort((a, b) => {
  const aPriority = statePriority[a]
  const bPriority = statePriority[b]

  if (aPriority && bPriority) {
    return aPriority - bPriority
  }

  return 0
})

class AccessPointState {
  static getRuName(value) {
    return stateRuNames[value]
  }

  static getStyleClass(value) {
    return stateStyles[value]
  }

  static getColorName(value) {
    return stateColorNames[value]
  }

  static getPriority(value) {
    return statePriority[value]
  }

  static getStateNames() {
    return stateNames
  }

  static getStateNamesByPriority() {
    return stateNamesByPriority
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
    return stateNamesByPriority.filter(name => this[name].length > 0)
  }
}

export default AccessPointState
