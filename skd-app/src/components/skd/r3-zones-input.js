'use strict'
import m from 'mithril'

export default class R3ZonesInput {
  constructor() {
    this.zonesTab_ = true
    this.zones_ = []
  }

  oninit(vnode) {
    this.zones_ = vnode.attrs.zones || []
  }

  onupdate(vnode) {
    if (vnode.attrs.zones !== this.zones_) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  view() {
    return m('', [
      m('nav.nav-pills.nav-justified', [
        m('a.nav-link', { class: this.zonesTab_ ? 'active' : '' }, 'Зоны -> Точки'),
        m('a.nav-link', { class: !this.zonesTab_ ? 'active' : '' }, 'Точки -> Зоны')
      ]),

      this.zonesTab_ ?
        m('', [
          
        ]) :
        m('')
    ])
  }
}
