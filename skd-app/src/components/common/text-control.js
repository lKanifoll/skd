'use strict'
import m from 'mithril';

export default class TextControl {
  constructor(vnode) {
    this.result = vnode.attrs.result;
    this.field = vnode.attrs.field;
  }
  view() {
    return m('.input-group.mb-3', [
      m('.input-group-prepend', m('span.input-group-text', this.field.title)),
      m('input.form-control', {
        type: 'text',
        value: this.field.defaultValue,
        oninput: (e) => this.result[this.field.name] = e.target.value
      })
    ]);
  }
}
