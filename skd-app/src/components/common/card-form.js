import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import BasicComponent from './basic-component'
import CustomDialog from './custom-dialog'

export default class CardForm extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = `card_form_${genUuid()}`
    this.saving_ = false
    this.deleting_ = false
    this.deleteDialog_ = {
      redirect: '/',
      header: 'Точно удалить?',
      body: null
    }
    this.operationSuccess_ = false
  }

  oninit(vnode) {
    super.oninit(vnode)

    const opt = vnode.attrs
    this.controls_ = opt.controls || []
    this.componentPath_ = opt.path || '/'
    this.name_ = opt.name
    this.model_ = opt.model
    this.edit_ = !!opt.edit_form
    this.disabled_ = !!opt.disabled
    this.onCreated_ = opt.on_created || (() => {})
    this.onDeleted_ = opt.on_deleted || (() => {})

    if (opt.deleteDialog) {
      if (opt.deleteDialog.redirect) { this.deleteDialog_.redirect = opt.deleteDialog.redirect }
      if (opt.deleteDialog.header) { this.deleteDialog_.header = opt.deleteDialog.header }
    }
  }

  async onSubmit() {
    this.operationSuccess_ = false
    if (!this.model_ || !this.model_.valid) { return }

    this.saving_ = true
    if (this.edit_) {
      try {
        await this.model_.save().then(() => {
          this.operationSuccess_ = true
        })
      } catch (err) {
        this.onError(err, 'Не удалось сохранить')
      }
    } else {
      try {
        await this.model_.create()
        this.onCreated_(this.model_)
      } catch (err) {
        this.onError(err, 'Не удалось создать')
      }
    }
    this.saving_ = false
  }

  async onDelete() {
    if (!this.model_) { return }

    this.deleting_ = true
    try {
      await this.model_.delete()
      this.onDeleted_(this.model_)
    } catch (err) {
      this.onError(err, 'Не удалось удалить')
      this.deleteDialog_.body = null
      this.deleting_ = false
      throw err
    }
    this.deleting_ = false
  }

  async showDeleteDialog() {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header,
        confirmCb: async () => {
          await this.onDelete()
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() },
        confirmRedirect: this.deleteDialog_.redirect
      }
    )
  }

  view(vnode) {
    this.oninit(vnode)
    return m(this.componentName_, [
      this.operationSuccess_ ? m('#operation_success') : null,
      m('form.card.shadow-sm', { onsubmit: event => { event.preventDefault(); this.onSubmit() } }, [
        m('.card-header.d-flex.align-items-center', [
          m('h4.mr-1.flex-grow-1', this.name_),
          m('', [
            this.edit_ ? [
              m('button.btn.btn-outline-dark.mr-1', { type: 'submit', disabled: !this.model_.valid || this.disabled_ }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.far.fa-save')),
              m('button.btn.btn-outline-danger', { type: 'button', disabled: this.disabled_, onclick: () => this.showDeleteDialog() }, this.deleting_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fas.fa-trash-alt'))
            ] : m('button.btn.btn-outline-success', { type: 'submit', disabled: !this.model_.valid || this.disabled_ }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fa.fa-plus'))
          ])
        ]), // card-header
        m('.card-body', [
          m(`#${this.componentName_}_status`),
          this.controls_.map(control => m('.mb-1', m(control.class, { ...control.attrs, model: control.attrs.model || this.model_ })))
        ])
      ]), // card

      this.deleteDialog_.body
    ])
  }
}
