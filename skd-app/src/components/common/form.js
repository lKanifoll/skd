'use strict'
import m from 'mithril';
import FormControl from './form-control';

export default class Form {
  constructor() {
  }
  updateVars(vnode) {
    let options = vnode.attrs.formOptions;
    this.title = (options && options.title)?options.title:'';
    this.buttonText = (options && options.buttonText)?options.buttonText:'Ok';
    this.fields = (options && options.fields)?options.fields:[];
    this.formData = (options && options.formData)?options.formData:{};
    this.loading = options && options.loading;
    this.error = options && options.error;
    this.isFieldsSelectable = options && options.isFieldsSelectable;
    this.onsubmit = vnode.attrs.onsubmit;
  }
  oninit(vnode) {
    this.updateVars(vnode);
  }
  view(vnode) {
    this.updateVars(vnode);
    return m('.card.shadow', [
      m('.card-header', this.title),
      m('.card-body', [
        (this.error)? m('.text-center.text-danger', this.error): null,
        (this.loading)?
        m('.text-center', m('.spinner-grow.text-success.m-5')):
        this.fields.map(f => m(FormControl, { field: f, fieldObject: this.formData, isSelectable: this.isFieldsSelectable })),
        m('button.btn.btn-outline-success.btn-block', {
          onclick: () => this.onsubmit(),
          disabled: this.loading
        }, this.buttonText)
      ])
    ]);
  }
}
