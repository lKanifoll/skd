'use strict'
import m from 'mithril';
import ExpireTimePicker from '../date-time/expire-time-picker'

export default class ExpireControl {
  constructor() {
  }
  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }
  view() {
    return m('.input-group.mb-3', [
      m('.input-group-prepend', m('span.input-group-text', this.field.title)),
      m(ExpireTimePicker, {
        expire: this.obj[this.field.name]? this.obj[this.field.name] : '',
        on_input_cb: expire => this.obj[this.field.name] = expire
      })
    ]);
  }
}
