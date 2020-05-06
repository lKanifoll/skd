'use strict'
import m from 'mithril';

export default class SelectControl {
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
      m('select.custom-select', {
        oninput: (e) => this.obj[this.field.name] = +e.target.value
        },
        this.field.options.values.map((val, i) => m('option', {
          value: i,
          selected: i === (this.obj[this.field.name] ? this.obj[this.field.name] : 0)
        }, val))
      )
    ]);
  }
}
