'use strict'
import m from 'mithril';
import DropdownInput from '../../dropdown-input'
import FormControl from './form-control'

export default class DropdownControl extends FormControl {
  constructor(vnode) {
    super(vnode)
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
        disabled: this.isSelectable && !this.field.checked,
        values: this.field.options.values,
        required: this.field.options.required,
        current_value: this.obj[this.field.name]? this.obj[this.field.name] : '',
        on_input_cb: value => this.obj[this.field.name] = value
      })
    ]);
  }
}
