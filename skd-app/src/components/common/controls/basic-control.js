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

  view(vnode) {
    this.oninit(vnode)
  }
}
