'use strict'
import m from 'mithril'
import jquery from 'jquery'

export default class ConfirmDialog {
  constructor(vnode) {
    this.question_ = vnode.attrs.question
    this.callback_ = vnode.attrs.on_confirm_cb
    this.id_ = vnode.attrs.id
    this.bHide_ = false
  }

  oncreate() {
    jquery(`#${this.id_}`).modal('show')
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

    return m('div', { class: 'modal fade', id: this.id_, tabindex: '-1', role: 'dialog', 'aria-hidden': 'true', 'aria-labelledby': 'modTitle' },
      m('div', { class: 'modal-dialog modal-dialog-centered', role: 'document' },
        m('div', { class: 'modal-content' }, [
          m('div', { class: 'modal-header' }, [
            m('h5', { class: 'modal-title', id: 'modTitle' }, this.question_),
          ]),
          m('div', { class: 'modal-footer' }, [
            m('button', { type: 'button', class: 'btn btn-outline-secondary', 'data-dismiss': 'modal'}, 'Отмена'),
            m('button', { type: 'button', class: 'btn btn-outline-danger', onclick: () => { this.pass() } }, 'Да')
          ])
        ])
      )
    )
  }
}
