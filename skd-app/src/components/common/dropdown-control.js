'use strict'
import m from 'mithril';
import DropdownInput from '../dropdown-input'

export default class DropdownControl {
  constructor() {
  }
  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }
  view(vnode) {
    this.isSelectable = vnode.attrs.isSelectable;

    return m('.input-group.mb-1', [
      m('.input-group-prepend', [
        (this.isSelectable)?
        m('.input-group-text', [
          m('input', {
            type: 'checkbox',
            checked: this.field.checked,
            onchange: e => this.field.checked = e.target.checked
          })
        ]):null,
        m('span.input-group-text', this.field.title)
      ]),
      m(DropdownInput, {
        values: this.field.options.values,
        required: this.field.options.required,
        current_value: this.obj[this.field.name]? this.obj[this.field.name] : '',
        on_input_cb: value => this.obj[this.field.name] = value
      })
    ]);
  }
}
