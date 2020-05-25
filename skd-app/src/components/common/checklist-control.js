'use strict';
import m from 'mithril';

export default class ChecklistControl {
  constructor() {
  }
  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }
  view(vnode) {
    this.isSelectable = vnode.attrs.isSelectable;

    return m('.checklist.mb-2', [
      m('.card', [
        m('.card-header', [
          (this.isSelectable)?
          m('input.mr-2', {
            type: 'checkbox',
            checked: this.field.checked,
            onchange: e => this.field.checked = e.target.checked
          }):null,
          m('span', this.field.title)
        ]),
        m('.card-body', [
          this.field.options.values.map((val) => m('.checklist-item', [
            m('.checkbox-wrapper', m('input', { 
              type: 'checkbox',
              value: val.name,
              checked: this.obj[this.field.name].includes(val.name),
              onchange: e => {
                if (e.target.checked) {
                  if (!(this.obj[this.field.name].includes(e.target.value))) {
                    this.obj[this.field.name].push(e.target.value);
                  }
                } else {
                  let index = this.obj[this.field.name].indexOf(e.target.value);
                  if (index > -1) {
                    this.obj[this.field.name].splice(index, 1);
                  }
                }
              }
            })),
            m('.text-wrapper', val.description)
          ]))
        ])
      ])
    ]);
  }
}

