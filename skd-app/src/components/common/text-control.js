'use strict'
import m from 'mithril'
import FormControl from './form-control'

export default class TextControl extends FormControl {
  constructor(vnode) {
    super(vnode)
  }

  view(vnode) {
    this.isError = this.field.options && this.field.options.pattern && !this.field.options.pattern.test(this.obj[this.field.name]);
    this.errorText = (this.field.options && this.field.options.errorText) ? this.field.options.errorText : '';
    this.isSelectable = vnode.attrs.isSelectable;

    return m('.mb-1', [
      m('.input-group', [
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
        m('input.form-control'+(this.isError?'.is-invalid':''), {
          type: 'text',
          disabled: this.isSelectable && !this.field.checked,
          value: this.obj[this.field.name]? this.obj[this.field.name] : '',
          oninput: e => this.obj[this.field.name] = e.target.value
        }),
      ]),
      m('small.text-danger.float-right', {style:(this.isError)?'':'display:none'}, this.errorText)
    ]);
  }
}
