'use strict'
import m from 'mithril';
import ConfirmDialog from '../confirm-dialog'

export default class Form {
  constructor() {
    this.dialog = null;
  }

  updateVars(vnode) {
    let options = vnode.attrs.formOptions;
    this.title = (options && options.title)?options.title:'';
    this.submitButtonText = (options && options.submitButtonText)?options.submitButtonText:'Ok';
    this.fields = (options && options.fields)?options.fields:[];
    this.formData = (options && options.formData)?options.formData:{};
    this.loading = options && options.loading;
    this.error = options && options.error;
    this.isFieldsSelectable = options && options.isFieldsSelectable;

    this.onsubmit = vnode.attrs.onsubmit;

    this.savingEnabled = (options && options.saveOptions)?options.saveOptions.enabled:false;
    this.onsave = (this.savingEnabled)?options.saveOptions.onsave:()=>{};

    this.deletionEnabled = (options && options.deleteOptions)?options.deleteOptions.enabled:false;
    this.ondelete = (this.deletionEnabled)?options.deleteOptions.ondelete:()=>{};
    this.deleteQuestion = (this.deletionEnabled)?options.deleteOptions.question:'';
  }

  oninit(vnode) {
    this.updateVars(vnode);
  }

  view(vnode) {
    this.updateVars(vnode);

    return m('.card.shadow', [
      m('form.card-header.d-flex.align-items-center', { onsubmit: e => { e.preventDefault(); this.onsubmit() } }, [
        m('h4.flex-grow-1', this.title),
        (this.savingEnabled)?
        m('button.btn.btn-outline-dark.mr-2', {
          type: 'button',
          onclick: () => this.onsave()
        }, m('i.fas.fa-save')):null,
        (this.deletionEnabled)?
        m('button.btn.btn-outline-danger', {
          type: 'button',
          onclick: () => {
            this.dialog = m(ConfirmDialog, {
              id: 'delete_card_dialog',
              question: this.deleteQuestion,
              on_confirm_cb: () => this.ondelete(),
              on_cancel_cb: () => this.dialog = null
            })
          }
        }, m('i.fas.fa-trash-alt')):null
      ]),
      m('.card-body', [
        (this.error)? m('.text-center.text-danger', this.error): null,
        (this.loading)?
        m('.text-center', m('.spinner-grow.text-success.m-5')):
        this.fields.map(f => m(f.controlClass, { field: f, fieldObject: this.formData, isSelectable: this.isFieldsSelectable })),
        (this.submitButtonText)?
        m('button.btn.btn-outline-success.btn-block', {
          type: 'submit',
          onclick: () => this.onsubmit(),
          disabled: this.loading
        }, this.submitButtonText):null,
        this.dialog
      ])
    ]);
  }
}
