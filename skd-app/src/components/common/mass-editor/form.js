import m from 'mithril'
import Localized from '../../../models/localiztion'

export default class Form {
  updateVars(vnode) {
    this.localized_ = new Localized()
    const options = vnode.attrs.formOptions
    this.title = (options && options.title) ? options.title : ''
    this.submitButtonText = (options && options.submitButtonText) ? options.submitButtonText : ''
    this.fields = (options && options.fields) ? options.fields : []
    this.formData = (options && options.formData) ? options.formData : {}
    this.loading = options && options.loading
    this.error = options && options.error
    this.isFieldsSelectable = options && options.isFieldsSelectable

    this.onsubmit = vnode.attrs.onsubmit
  }

  oninit(vnode) {
    this.updateVars(vnode)
  }

  view(vnode) {
    this.updateVars(vnode)

    return m('form.card.shadow', { onsubmit: e => { e.preventDefault(); this.onsubmit() } }, [
      m('.card-header', m('h4', this.title)),
      m('.card-body', [
        (this.error) ? m('.text-center.text-danger', this.error) : null,
        (this.loading)
          ? m('.text-center', m('.spinner-grow.text-success.m-5'))
          : this.fields.map(f => m(f.controlClass, { field: f, fieldObject: this.formData, isSelectable: this.isFieldsSelectable })),
        m('button.btn.btn-outline-success.btn-block', {
          type: 'submit',
          disabled: this.loading
        }, this.submitButtonText),
        this.dialog
      ])
    ])
  }
}
