'use strict'
import m from 'mithril';
import FormControl from './form-control';

export default class Form {
  constructor(vnode) {
    this.result = vnode.attrs.result;
    this.buttonText = (vnode.attrs.buttonText)?vnode.attrs.buttonText:'Ok';
    vnode.attrs.fields.forEach(f => this.result[f.name] = f.defaultValue);
  }
  view(vnode) {
    return m('.card.shadow', [
      m('.card-header', vnode.attrs.title),
      m('.card-body', [
        vnode.attrs.fields.map(f => m(FormControl, { field: f, result: this.result })),
        m('button.btn.btn-outline-success', {
          onclick: () => vnode.attrs.buttonClick()
        }, this.buttonText)
      ])
    ]);
  }
}
