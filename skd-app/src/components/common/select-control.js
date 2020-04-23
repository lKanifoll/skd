'use strict'
import m from 'mithril';

export default class SelectControl {
  constructor(vnode) {
    this.result = vnode.attrs.result;
    this.field = vnode.attrs.field;
  }
  view() {
    return m('.input-group.mb-3', [
      m('.input-group-prepend', m('label.input-group-text', this.field.title)),
      m('select.custom-select', {
        oninput: (e) => this.result[this.field.name] = e.target.value
      }, 
      this.field.options.values.map((val, i) => m('option', { value: i, selected: i === this.field.defaultValue }, val)))
    ]);
  }
}
