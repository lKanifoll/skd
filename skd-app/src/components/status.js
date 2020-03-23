'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

export default class Status {
  constructor() {
    this.id_ = genUuid()
    this.type_ = 'success'
    this.message_ = ''
  }

  onremove() {
    const e = document.getElementById(this.id_)
    // if (e) { m.mount(e, null) }
    if (e) {
      while(e.firstChild){
          e.removeChild(e.firstChild)
        }
    }
  }

  update() {
    const e = document.getElementById(this.id_)
    if (!e) { return }

    m.mount(e, {
      view: () => {
        return m(`.alert.alert-dismissable.fade.show`, { role: 'alert', class: `alert-${this.type_}` }, [
          m('button.close', { type: 'button', 'data-dismiss': 'alert' }, m('i.fa.fa-times')),
          this.message_,
        ])
      }
    })
  }

  set success(message) {
    this.clear()
    this.type_ = 'success'
    this.message_ = message
    this.update()
  }

  set error(message) {
    this.clear()
    this.type_ = 'danger'
    this.message_ = message
    this.update()
  }

  set warning(message) {
    this.clear()
    this.type_ = 'warning'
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
