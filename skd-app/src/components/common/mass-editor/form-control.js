import m from 'mithril'
import Localized from '../../../models/localiztion'

export default class FormControl {
  oninit(vnode) {
    this.localized_ = new Localized()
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
