'use strict'
import m from 'mithril'

export default class FormControl {
  constructor() {
  }

  oninit(vnode) {
    this.field = vnode.attrs.field
    this.obj = vnode.attrs.fieldObject
  }

  onupdate(vnode) {
    if (this.field !== vnode.attrs.field || this.obj !== vnode.attrs.fieldObject) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  view() {
    return null
  }
}
