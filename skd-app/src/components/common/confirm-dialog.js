import m from 'mithril'
import jquery from 'jquery'
import Localized from '../../models/localiztion'

export default class ConfirmDialog {
  constructor() {
    this.localized_ = new Localized()
    this.question_ = ''
    this.callback_ = (() => {})
    this.cancelCb_ = (() => {})
    this.id_ = ''
    this.closed_ = false
  }

  oninit(vnode) {
    this.question_ = vnode.attrs.question
    this.callback_ = vnode.attrs.on_confirm_cb || (() => {})
    this.cancelCb_ = vnode.attrs.on_cancel_cb || (() => {})
    this.id_ = vnode.attrs.id
    this.closed_ = false
  }

  onupdate(vnode) {
    this.callback_ = vnode.attrs.on_confirm_cb || (() => {})
    this.cancelCb_ = vnode.attrs.on_cancel_cb || (() => {})
    if (this.id_ !== vnode.attrs.id || this.question_ !== vnode.attrs.question) {
      this.oninit(vnode)
      jquery(`#${this.id_}`).modal('show')
      this.closed_ = false
      m.redraw()
    }
  }

  oncreate() {
    const dialog = jquery(`#${this.id_}`)
    dialog.on('shown.bs.modal', () => m.redraw())
    dialog.on('hidden.bs.modal', () => {
      jquery(`#${this.id_}`).modal('dispose')
      if (!this.closed_) { this.cancelCb_(); this.closed_ = true }
      m.redraw()
    })
    dialog.modal('show')
  }

  pass() {
    this.closed_ = true
    jquery(`#${this.id_}`).modal('hide')
    this.callback_.apply()
    document.querySelectorAll(`#${this.id_}`).forEach(element => element.remove())
    document.querySelectorAll('.modal-backdrop').forEach(element => element.remove())
  }

  cancel() {
    this.closed_ = true
    jquery(`#${this.id_}`).modal('hide')
    document.querySelectorAll(`#${this.id_}`).forEach(element => element.remove())
    document.querySelectorAll('.modal-backdrop').forEach(element => element.remove())
    this.cancelCb_()
  }

  view(vnode) {
    return m('.modal.fade', {
      id: this.id_,
      tabindex: '-1',
      role: 'dialog',
      'aria-hidden': 'true',
      'aria-labelledby': `${this.id_}_modTitle`
    },
    m('.modal-dialog.modal-dialog-centered', { role: 'document' },
      m('.modal-content', [
        this.question_ ? m('.modal-header', [
          m('h5.modal-title', { id: `${this.id_}_modTitle` }, this.question_),
        ]) : null,
        vnode.children.length ? m('', vnode.children) : null,
        m('.modal-footer', [
          m('button.btn.btn-outline-secondary', {
            type: 'button',
            'data-dismiss': 'modal',
            'data-target': this.id_,
            onclick: this.cancel.bind(this)
          }, this.localized_.dialogButtonCancel),
          m('button.btn.btn-outline-danger', { type: 'button', onclick: this.pass.bind(this) }, this.localized_.dialogButtonYes)
        ])
      ])))
  }
}
