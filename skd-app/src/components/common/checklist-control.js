'use strict';
import m from 'mithril';

export default class ChecklistControl {
  constructor() {
  }

  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }

  processCheckbox(elem) {
    if (elem.checked) {
      if (!(this.obj[this.field.name].includes(elem.value))) {
        this.obj[this.field.name].push(elem.value);
      }
    } else {
      let index = this.obj[this.field.name].indexOf(elem.value);
      if (index > -1) {
        this.obj[this.field.name].splice(index, 1);
      }
    }
  }

  view(vnode) {
    this.isSelectable = vnode.attrs.isSelectable;
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
    let enabled = this.field && this.field.title;

    return (enabled)?
    m('.checklist.mb-2', [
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
              id: val.uid,
              value: val.name,
              checked: this.obj[this.field.name].includes(val.name),
              onchange: e => this.processCheckbox(e.target)
            })),
            m('.text-wrapper', {
              onclick: () => {
                let cb = document.getElementById(val.uid);
                cb.checked = !cb.checked;
                this.processCheckbox(cb);
              }
            }, val.description)
          ]))
        ])
      ])
    ]):null;
  }
}

