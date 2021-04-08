class ControllerBackupState {
  constructor() {
    this.controller_ = ''
    this.line1_ = {
      backupLine: null,
      disabled: false
    }
    this.line2_ = {
      backupLine: null,
      disabled: false
    }

    this.searchText_ = ''
  }

  get controller() { return this.controller_ }

  get line1() { return this.line1_ }

  get backupLine1() { return this.line1_.backupLine }

  get disabled1() { return this.line1_.disabled }

  get line2() { return this.line2_ }

  get backupLine2() { return this.line2_.backupLine }

  get disabled2() { return this.line2_.disabled }

  get searchText() { return this.searchText_ }

  set controller(value) {
    this.controller_ = value
    this.searchText_ = value
  }

  set backupLine1(value) { this.line1_.backupLine = value }

  set disabled1(value) { this.line1_.disabled = !!value }

  set backupLine2(value) { this.line2_.backupLine = value }

  set disabled2(value) { this.line2_.disabled = !!value }

  set searchText(value) { this.searchText_ = value }
}

export default ControllerBackupState
