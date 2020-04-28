'use strict'
import m from 'mithril';

export default class TextControl {
  constructor() {
  }
  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }
  view() {
    this.isError = this.field.options && this.field.options.pattern && !this.field.options.pattern.test(this.obj[this.field.name]);
    this.errorText = (this.field.options && this.field.options.errorText) ? this.field.options.errorText : '';
    return m('.mb-3', [
      m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', this.field.title)),
        m('input.form-control'+(this.isError?'.is-invalid':''), {
          type: 'text',
          value: this.obj[this.field.name]? this.obj[this.field.name] : '',
          oninput: e => this.obj[this.field.name] = e.target.value
        }),
      ]),
      m('small.text-danger.float-right', {style:{display:(this.isError)?'block':'none'}}, this.errorText)
    ]);
  }
}
