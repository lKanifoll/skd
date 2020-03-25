'use strict'
import m from 'mithril'
import jquery from 'jquery'

export default class ConfirmDialog {
  constructor() {
    this.question_ = ''
    this.callback_ = (() => {})
    this.id_ = ''
    this.bHide_ = false
  }

  oninit(vnode) {
    this.question_ = vnode.attrs.question
    this.callback_ = vnode.attrs.on_confirm_cb || (() => {})
    this.id_ = vnode.attrs.id
    this.bHide_ = false
  }

  onupdate(vnode) {
    if (this.id_ !== vnode.attrs.id || this.question_ !== vnode.attrs.question) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  oncreate() {
    const dialog = jquery(`#${this.id_}`)
    dialog.modal('show')
    dialog.on('hidden.bs.modal', () => m.redraw())
  }

  onremove() {
    jquery(`#${this.id_}`).modal('dispose');
  }

  pass() {
    this.bHide_ = true
    jquery(`#${this.id_}`).modal('hide')
    this.callback_.apply()
  }

  view() {
    if (this.bHide_) {
      return m('')
    }

    return m('.modal.fade', { id: this.id_, tabindex: '-1', role: 'dialog', 'aria-hidden': 'true', 'aria-labelledby': this.id_ + '_modTitle' },
      m('.modal-dialog.modal-dialog-centered', { role: 'document' },
        m('.modal-content', [
          m('.modal-header', [
            m('h5.modal-title', { id: this.id_ + '_modTitle' }, this.question_),
          ]),
          m('.modal-footer', [
            m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal', 'data-target': this.id }, 'Отмена'),
            m('button.btn.btn-outline-danger', { type: 'button', onclick: () => { this.pass() } }, 'Да')
          ])
        ])
      )
    )
  }
}
