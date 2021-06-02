class AccessPointState {
  constructor() {
    this.stateRuNames_ = {
      NORMAL: 'На дежурстве',
      BLOCKED: 'Заблокировано',
      BLOCKED_SIDE_A: 'Заблокирована сторона A',
      BLOCKED_SIDE_B: 'Заблокирована сторона B',
      UNBLOCKED: 'Разблокирована',
      GUARDED: 'На охране'
    }
    this.NORMAL = []
    this.BLOCKED = []
    this.BLOCKED_SIDE_A = []
    this.BLOCKED_SIDE_B = []
    this.UNBLOCKED = []
    this.GUARDED = []
  }

  getRuName(value) {
    return this.stateRuNames_[value]
  }
}

export default AccessPointState
