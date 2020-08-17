'use strict'

export default class BasicControl {
  constructor() {
    this.opt_ = {}
  }

  oninit(vnode) {
    this.opt_ = vnode.attrs
  }

  oncreate() {
  }

  onupdate() {
  }

  isInputValid() { return true }

  view(vnode) {
    this.oninit(vnode)
  }
}
