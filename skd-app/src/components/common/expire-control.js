'use strict'
import m from 'mithril'
import ExpireTimePicker from '../date-time/expire-time-picker'
import FormControl from '../common/form-control'

export default class ExpireControl extends FormControl {
  constructor(vnode) {
    super(vnode)
  }

  view(vnode) {
    this.isSelectable = vnode.attrs.isSelectable

    return m('.input-group.mb-1', [
      m('.input-group-prepend', [
        (this.isSelectable)?
        m('.input-group-text', [
          m('input', {
            type: 'checkbox',
            checked: this.field.checked,
            onchange: e => this.field.checked = e.target.checked
          })
        ]) : null,
        m('span.input-group-text', this.field.title)
      ]),
      m(ExpireTimePicker, {
        expire: this.obj[this.field.name] ? this.obj[this.field.name] : '',
        on_input_cb: expire => this.obj[this.field.name] = expire
      })
    ])
  }
}
