import m from 'mithril'
// import NumberInput from '../common/controls/number-input'
// import TextInput from '../common/controls/text-input'

export default class R3ZonesInput {
  constructor() {
    this.zonesTab_ = true
    this.zones_ = []
    this.points_ = []
    this.newZone_ = 1
    // this.newZone_ = {
    //   id: 1,
    //   description: ''
    // }
    this.dragPoint_ = null
    this.pointsMap_ = new Map()
    this.dragging_ = null
  }

  oninit(vnode) {
    this.zones_ = vnode.attrs.zones || []
    this.points_ = vnode.attrs.points || []
    this.connectionModel_ = vnode.attrs.connectionModel || []

    this.points_.sort((a, b) => {
      if (a.name < b.name) { return -1 }
      if (a.name > b.name) { return 1 }
      return 0
    })

    this.pointsMap_.clear()
    this.points_.forEach(point => this.pointsMap_.set(point.uuid, { uuid: point.uuid, name: point.name, in_zones: [] }))

    this.zones_.forEach(zone => {
      zone.access_points.forEach(uuid => {
        const point = this.pointsMap_.get(uuid)
        if (!point) {
          this.pointsMap_.set(uuid, { uuid, name: 'Точка прохода удалена!', in_zones: [Number.parseInt(zone.id, 10)] })
        } else {
          point.in_zones.push(zone.id)
        }
      })
      zone.access_points.sort(this.compareZonePoints.bind(this))
    })
    this.zones_.sort(this.compareZones.bind(this))

    this.pointsMap_.forEach(value => value.in_zones.sort())
  }

  compareZonePoints(a, b) {
    if (this.pointsMap_.get(a).name < this.pointsMap_.get(b).name) { return -1 }
    if (this.pointsMap_.get(a).name > this.pointsMap_.get(b).name) { return 1 }
    return 0
  }

  compareZones(a, b) {
    if (a.id < b.id) { return -1 }
    if (a.id > b.id) { return 1 }
    return 0
  }

  onupdate(vnode) {
    if (vnode.attrs.zones !== this.zones_ || vnode.attrs.points !== this.points_) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  onZonesTab(event) {
    event.preventDefault()
    this.zonesTab_ = true
  }

  onPointsTab(event) {
    event.preventDefault()
    this.zonesTab_ = false
  }

  onDropPoint(zone) {
    this.dragging_ = null

    if (!this.dragPoint_) { return }

    if (zone.access_points.every(item => item !== this.dragPoint_)) {
      this.pointsMap_.get(this.dragPoint_).in_zones.push(Number.parseInt(zone.id, 10))
      zone.access_points.push(this.dragPoint_)
      zone.access_points.sort(this.compareZonePoints.bind(this))
    }
    this.dragPoint_ = null
  }

  createZoneInput(zone, idx) {
    let style = ''
    const conn = this.connectionModel_
    const configZone = conn.config?.configuration.sec_zones.find(confZone => confZone.address === zone.id)
    // console.log('zone', zone)
    // console.log('conn.config?.configuration', conn.config?.configuration)

    if (this.dragPoint_) {
      // style = 'border-style: dashed; border-width: 6px;'
      if (this.dragging_ === zone.id) {
        style = zone.access_points.some(item => item === this.dragPoint_) ? 'background-color:#f1b0b7;' : 'background-color:#c3e6cb;'
      }
    }

    return m('.card.shadow-sm.mb-2', {
      style,
      key: `zone${zone.id}`,
      ondragover: event => { event.preventDefault(); this.dragging_ = zone.id },
      ondragleave: () => { this.dragging_ = null },
      ondrop: this.onDropPoint.bind(this, zone)
    }, [
      m('.card-body.d-flex.rounded', {
        style: `cursor:pointer; padding: 1rem; border: 6px dashed transparent;${this.dragPoint_ ? 'pointer-events: none; border-color: rgb(108,117,125, .4);' : ''}`,
      }, [
        m('.d-flex.flex-column.justify-content-start.w-25.pr-3.mr-1', [
          m('strong', zone.id),
          m('.overflow-auto.font-size-13.text-break.mb-2', configZone ? configZone.description : 'Отсутствует в конфигурации'),
          // configZones
          //   ? m('.overflow-auto.font-size-13.text-break.mb-2', configZone ? configZone.description : 'Отсутствует в конфигурации')
          //   : null,
          m('button.btn.btn-sm.btn-outline-danger.mb-2', {
            type: 'button',
            onclick: () => this.zones_.splice(idx, 1)
          }, m('i.far.fa-trash-alt'))
        ]),
        m('ul.list-group.w-75.mb-2', [
          zone.access_points.map(point => m('li.list-group-item', {
            key: point,
            style: this.dragPoint_ === point ? 'background-color:#ffb0b7' : '',
            ondragover: event => { event.preventDefault(); this.dragging_ = zone.id },
          }, m('.d-flex.justify-content-between', this.pointsMap_.get(point).name, m('span.text-danger', {
            onclick: () => { zone.access_points = zone.access_points.filter(item => item !== point) }
          }, m('i.fa.fa-times'))))),
        ])
      ])
    ])

    // return m('.card.shadow-sm.mb-2', {
    //   style,
    //   ondragover: event => { event.preventDefault(); this.dragging_ = zone.id },
    //   ondragleave: () => { this.dragging_ = null },
    //   ondrop: this.onDropPoint.bind(this, zone)
    // }, [
    //   m('.card-header.d-flex.justify-content-between.align-items-center', [
    //     m('.d-flex', [
    //       m('strong', zone.id),
    //       m('.mx-2', 'Description')
    //     ]),
    //     m('button.btn.btn-sm.btn-outline-danger', {
    //       type: 'button',
    //       onclick: () => this.zones_.splice(idx, 1)
    //     }, m('i.far.fa-trash-alt'))
    //   ]),
    //   m('.card-body', {
    //     style: 'cursor:pointer;',
    //   }, m('ul.list-group.mb-2', [
    //     zone.access_points.map(point => m('li.list-group-item', {
    //       key: point,
    //       style: this.dragPoint_ === point ? 'background-color:#ffb0b7' : '',
    //       ondragover: event => { event.preventDefault(); this.dragging_ = zone.id },
    //     }, m('.d-flex.justify-content-between', this.pointsMap_.get(point).name, m('span.text-danger', {
    //       onclick: () => { zone.access_points = zone.access_points.filter(item => item !== point) }
    //     }, m('i.fa.fa-times'))))),
    //   ]))
    // ])

    // return m('.row.pt-2.px-2.mb-2', {
    //   style,
    //   ondragover: event => { event.preventDefault(); this.dragging_ = zone.id },
    //   ondragleave: () => { this.dragging_ = null },
    //   ondrop: this.onDropPoint.bind(this, zone)
    // }, [
    //   m('.col-lg-2.d-flex.align-items-center.justify-content-center', m('strong', zone.id)),
    //   m('.col-lg-8', {
    //     style: 'cursor:pointer;',
    //   }, m('ul.list-group.mb-2', [
    //     zone.access_points.map(point => m('li.list-group-item', {
    //       key: point,
    //       style: this.dragPoint_ === point ? 'background-color:#ffb0b7' : '',
    //       ondragover: event => { event.preventDefault(); this.dragging_ = zone.id },
    //     }, m('.d-flex.justify-content-between', this.pointsMap_.get(point).name, m('span.text-danger', {
    //       onclick: () => { zone.access_points = zone.access_points.filter(item => item !== point) }
    //     }, m('i.fa.fa-times'))))),
    //   ])),
    //   m('.col-lg-2.d-flex.align-items-stretch.text-center', m('button.btn.btn-sm.btn-outline-danger.mb-2', {
    //     type: 'button',
    //     onclick: () => this.zones_.splice(idx, 1)
    //   }, m('i.far.fa-trash-alt')))
    // ])
  }

  onNewZone() {
    if (!this.newZone_ || this.zones_.some(item => item.id === this.newZone_)) { return }

    this.zones_.push({ id: this.newZone_, access_points: [] })
    this.zones_.sort(this.compareZones.bind(this))
    ++this.newZone_
  }

  onNewZoneInput(event) {
    const value = event.target.value
    if (!value) { this.newZone_ = ''; return }

    this.newZone_ = Number.parseInt(event.target.value, 10)
    if (Number.isNaN(this.newZone_)) { this.newZone_ = '' }
  }

  createZonesTab() {
    let mheight_L, mheight_R
    if (window.innerHeight > 969) {
      mheight_L = '543px'
      mheight_R = '589px'
    } else if (window.innerHeight > 800) {
      mheight_L = '347px'
      mheight_R = '393px'
    } else {
      mheight_L = '298px'
      mheight_R = '344px'
    }
    return m('.d-flex.mt-2', [
      m('.w-50.mr-3', [
        m('.mb-2', { style: this.zones_.length ? `display: block; max-height: ${mheight_L}; overflow: hidden auto` : 'display: none' }, this.zones_.map(this.createZoneInput.bind(this))),
        m('.input-group', [
        // m('.d-inline-flex.w-100', [
          m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'button', onclick: this.onNewZone.bind(this) }, m('i.fa.fa-plus'))),
          // m(NumberInput, {
          //   required: true,
          //   model: this.newZone_,
          //   model_prop: 'id'
          // }),
          // m(TextInput, {
          //   required: false,
          //   model: this.newZone_,
          //   model_prop: 'description',
          //   placeholder: 'Описание'
          // })
          m('input.form-control', {
            type: 'text',
            value: this.newZone_,
            oninput: event => this.onNewZoneInput(event)
          })
        ])
      ]),

      (this.zones_.length && this.pointsMap_.size)
        ? m('.d-flex.flex-column.align-items-center', [
          m('.border-secondary.flex-fill', { style: 'border: 1px solid; width: 0; opacity: .4' }),
          m('', { style: 'opacity: .6' }, m('i.fas.fa-long-arrow-alt-left')),
          m('.border-secondary.flex-fill', { style: 'border: 1px solid; width: 0; opacity: .4' }),
        ])
        : null,

      m('.w-50.ml-3', {
        style: `max-height: ${mheight_R}; overflow: hidden auto`
      }, [
        m('ul.list-group', this.points_.map(point => m('li.list-group-item', {
          key: point.uuid,
          draggable: true,
          style: 'cursor: move;',
          onmousedown: event => { if (event.button === 0) { this.dragPoint_ = point.uuid } },
          onmouseup: () => { this.dragPoint_ = null },
          // ondrag: () => { this.dragPoint_ = point.uuid },
          ondragend: () => { this.dragPoint_ = null }
        }, m('.d-flex.align-items-center', m('i.fas.fa-ellipsis-v'), m('.mx-3', point.name))))),
      ])
    ])
  }

  createPointsTab() {
    let mheight
    if (window.innerHeight > 969) {
      mheight = '589px'
    } else if (window.innerHeight > 800) {
      mheight = '393px'
    } else {
      mheight = '344px'
    }
    return m('div', { style: `display: block; max-height: ${mheight}; overflow: hidden auto` }, m('ul.list-group', this.points_.map(point => m('li.list-group-item', m('.row', [
      m('.col-lg-6', point.name),
      m('.col-lg-6.text-center', m('strong', this.pointsMap_.get(point.uuid).in_zones.join(', ')))
    ])))))
  }

  view() {
    return m('', [
      m('.btn-group.w-100.mb-2', [
        m('button.btn.btn-outline-primary.w-50', {
          class: this.zonesTab_ ? 'active' : '',
          style: 'border-right-color: #006FE6;',
          onclick: this.onZonesTab.bind(this)
        }, 'Распределение точек по зонам'),
        m('button.btn.btn-outline-primary.w-50', {
          class: !this.zonesTab_ ? 'active' : '',
          style: 'border-left-color: #006FE6;',
          onclick: this.onPointsTab.bind(this)
        }, 'Распределение зон по точкам')
      ]),
      // m('ul.nav.nav-pills.nav-justified.mb-2', [
      //   m('li.nav-item', m('a.nav-link', { class: this.zonesTab_ ? 'active' : '', href: '#', onclick: this.onZonesTab.bind(this) }, 'Распределение точек по зонам')),
      //   m('li.nav-item', m('a.nav-link', { class: !this.zonesTab_ ? 'active' : '', href: '#', onclick: this.onPointsTab.bind(this) }, 'Распределение зон по точкам'))
      // ]),

      this.zonesTab_ ? this.createZonesTab() : this.createPointsTab()
    ])
  }
}
