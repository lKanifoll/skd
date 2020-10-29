'use strict'
import m from 'mithril'
import Form from './form'
import ConfirmDialog from '../../confirm-dialog'

export default class EditForm extends Form {
  constructor(vnode) {
    super(vnode)
    this.dialog_ = null
    this.saving_ = false
    this.deleting_ = false
  }

  updateVars(vnode) {
    super.updateVars(vnode)
    const options = vnode.attrs.formOptions
    this.onsave = options.saveOptions.onsave || (() => {})
    this.ondelete = options.deleteOptions.ondelete || (() => {})
    this.deleteQuestion = options.deleteOptions.question || 'Действительно хотите удалить?'
  }

  view(vnode) {
    this.updateVars(vnode)

    return m('form.card.shadow', { onsubmit: e => { e.preventDefault(); this.onsave() } }, [
      m('.card-header.d-flex.align-items-center', [
        m('h4.flex-grow-1', this.title),
        m('button.btn.btn-outline-dark.mr-2', { type: 'submit', disabled: this.saving_ }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.far.fa-save')),
        m('button.btn.btn-outline-danger', {
          type: 'button',
          disabled: this.deleting_,
          onclick: () => {
            this.deleting_ = true
            this.dialog_ = m(ConfirmDialog, {
              id: 'delete_card_dialog',
              question: this.deleteQuestion,
              on_confirm_cb: () => this.ondelete(),
              on_cancel_cb: () => { this.dialog_ = null; this.deleting_ = false }
            })
          }
        }, this.deleting_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-trash-alt'))
      ]), // card-header

      m('.card-body', [
        (this.error)? m('.text-center.text-danger', this.error): null,
        (this.loading)?
        m('.text-center', m('.spinner-grow.text-success.m-5')):
        this.fields.map(f => m(f.controlClass, { field: f, fieldObject: this.formData, isSelectable: this.isFieldsSelectable })),
        this.dialog_
      ]) // card-body
    ]) // form.card
  }
}
