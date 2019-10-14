'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

export default class Status {
  constructor() {
    this.id_ = genUuid()
    this.success_ = true
    this.message_ = ''
  }

  onremove() {
    const e = document.getElementById(this.id_)
    if (e) { m.mount(e, null) }
  }

  update() {
    const e = document.getElementById(this.id_)
    if (!e) { return }

    m.mount(e, {
      view: () => {
        const cls = this.success_ ? 'alert-success' : 'alert-danger'
        return m(`.alert.alert-dismissable.fade.show`, { role: 'alert', class: cls }, [
          m('button.close', { type: 'button', 'data-dismiss': 'alert' }, m('i.fa.fa-times')),
          this.message_,
        ])
      }
    })
  }

  set success(message) {
    this.clear()
    this.success_ = true
    this.message_ = message
    this.update()
  }

  set error(message) {
    this.clear()
    this.success_ = false
    this.message_ = message
    this.update()
  }

  clear() {
    if (this.message_) {
      this.message_ = ''
      this.onremove()
    }
  }

  view() {
    return m(`#${this.id_}`)
  }
}
