'use strict'
import m from 'mithril'

export default class R3ZonesInput {
  constructor() {
    this.zonesTab_ = true
    this.zones_ = []
    this.points_ = []
    this.newZone_ = 1
  }

  oninit(vnode) {
    this.zones_ = vnode.attrs.zones || []
    this.points_ = vnode.attrs.points || []
  }

  onupdate(vnode) {
    if (vnode.attrs.zones !== this.zones_) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  onZones(event) {
    event.preventDefault()
    this.zonesTab_ = true
  }

  onPoints(event) {
    event.preventDefault()
    this.zonesTab_ = false
  }

  createZoneInput(zone) {
    return m('.row', [
      m('.col-lg-6', zone.id),
      m('.col-lg-6', m('ul.list-group', [
        zone.access_points.map(point => m('li.list-group-item', point.name)),
      ])),
    ])
  }

  view() {
    return m('', [
      m('nav.nav.nav-pills.nav-justified', [
        m('a.nav-link', { class: this.zonesTab_ ? 'active' : '', href: '#', onclick: this.onZones.bind(this) }, 'Зоны -> Точки'),
        m('a.nav-link', { class: !this.zonesTab_ ? 'active' : '', href: '#', onclick: this.onPoints.bind(this) }, 'Точки -> Зоны')
      ]),

      this.zonesTab_ ?
        m('',[
          this.zones_.map(this.createZoneInput.bind(this)),
          m('.input-group.mt-1', [
            m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'button' }, m('i.fa.fa-plus'))),
            m('input.form-control', {
              type: 'text',
              value: this.newZone_,
            })
          ])
        ]) :
        m('')
    ])
  }
}
