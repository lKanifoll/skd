import m from 'mithril'
import { DateTime } from 'luxon'

export default class PointLog {
  constructor() {
    this.activSign = false
    this.lastEventType = null
    this.lastEventBlink = ''
    this.blinkTimeout = null

    this.countCol = 1
    this.widthCol = 'col-md-3'
    this.indexCol = null
    this.propsAccessPoint = null

    this.employees_events_ = []

    this.mnemonicFromA = ''
    this.mnemonicFromB = ''

    this.onMotionOrderCb = () => {}
    this.onError = () => {}
  }

  oninit(vnode) {
    this.countCol = vnode.attrs.count_col || 1
    this.widthCol = vnode.attrs.width_col || 'col-md-3'
    this.indexCol = vnode.attrs.index_col || null
    this.propsAccessPoint = vnode.attrs.props_access_point || null
    // this.activSign = vnode.attrs.activ_point_uuid === vnode.attrs.props_access_point.propsAccessPoint.uuid || false
    this.lastEventType = vnode.attrs.last_event_type || null

    this.employees_events_ = vnode.attrs.employee_events || []

    this.mnemonicFromA = vnode.attrs.mnemonic_from_a || ''
    this.mnemonicFromB = vnode.attrs.mnemonic_from_b || ''

    this.onMotionOrderCb = vnode.attrs.on_motion_cb || (() => {})
    this.onError = vnode.attrs.on_error_cb || (() => {})
  }

  oncreate(vnode) {
    this.onMotionOrderCb = vnode.attrs.on_motion_cb || (() => {})
  }

  onupdate(vnode) {
    const m_redraw = (this.countCol !== vnode.attrs.count_col
    || this.widthCol !== vnode.attrs.width_col
    || this.indexCol !== vnode.attrs.index_col
    || this.propsAccessPoint !== vnode.attrs.props_access_point
    || this.employees_events_ !== vnode.attrs.employee_events
    || this.mnemonicFromA !== vnode.attrs.mnemonic_from_a
    || this.mnemonicFromB !== vnode.attrs.mnemonic_from_b)

    if (this.countCol !== vnode.attrs.count_col) this.countCol = vnode.attrs.count_col
    if (this.widthCol !== vnode.attrs.width_col) this.widthCol = vnode.attrs.width_col
    if (this.indexCol !== vnode.attrs.index_col) this.indexCol = vnode.attrs.index_col
    if (this.propsAccessPoint !== vnode.attrs.props_access_point) this.propsAccessPoint = vnode.attrs.props_access_point
    if (this.employees_events_ !== vnode.attrs.employee_events) this.employees_events_ = vnode.attrs.employee_events
    if (this.mnemonicFromA !== vnode.attrs.mnemonic_from_a) this.mnemonicFromA = vnode.attrs.mnemonic_from_a
    if (this.mnemonicFromB !== vnode.attrs.mnemonic_from_b) this.mnemonicFromB = vnode.attrs.mnemonic_from_b

    if (this.activSign !== (vnode.attrs.activ_point_uuid === this.propsAccessPoint.uuid)) {
      this.activSign = vnode.attrs.activ_point_uuid === this.propsAccessPoint.uuid
    }
    if (this.lastEventType !== vnode.attrs.last_event_type) {
      this.lastEventType = vnode.attrs.last_event_type
      this.lastEventBlink = '.event-blink'
      if (this.blinkTimeout) clearTimeout(this.blinkTimeout)
      this.blinkTimeout = setTimeout(() => { this.lastEventBlink = '' }, 5000)
    }

    if (m_redraw) m.redraw()
  }

  onremove() {
    clearTimeout(this.blinkTimeout)
  }

  changeAccessPointState(state) {
    const preState = this.propsAccessPoint.state
    this.propsAccessPoint.state = state
    this.propsAccessPoint.save()
      .catch((err) => {
        this.propsAccessPoint.state = preState
        this.onError(err)
      })
  }

  AccessPointName() {
    let point_state_icon = null
    let point_state_stale = ''
    let eventClassCss = ''
    switch (this.propsAccessPoint.state) {
      case 'BLOCKED':
        point_state_icon = m('i.fas.fa-lock.ml-2')
        point_state_stale = 'text-danger border-danger'
        break
      case 'UNBLOCKED':
        point_state_icon = m('i.fas.fa-lock-open.ml-2')
        point_state_stale = 'text-success border-success'
        break
      case 'GUARDED':
        point_state_icon = m('i.fas.fa-shield-alt.ml-2')
        point_state_stale = 'text-primary border-primary'
        break
      default:
        break
    }

    if (this.activSign && this.lastEventType) {
      switch (this.lastEventType) {
        case 'FORBIDDEN':
          eventClassCss = '.event-forbidden'
          break
        case 'EXECUTED':
          eventClassCss = '.event-executed'
          break
        case 'REQUEST':
          eventClassCss = '.event-request'
          break
        default:
          break
      }
    }
    return m('div', {
      style: 'position: sticky; top: 5px; z-index: 100'
    }, m('.title-post-security.title-point.shadow', {
      style: 'position: relative; z-index: 100;',
      class: point_state_stale
    }, [
      m(`h5.text-center.mb-0.mx-4.py-2${eventClassCss}${this.lastEventBlink}`, [
        this.propsAccessPoint.name,
        point_state_icon,
      ]),
    ]),
    m('.tab-floating.to-bottom', m('.row', [
      m('.col-auto.shadow.tab-floating-body', [
        m('.line-striped', { style: 'margin-top: -5px; margin-bottom: 5px;' }),
        this.propsAccessPoint && this.propsAccessPoint.state === 'NORMAL'
          ? [
            m('button.mx-1.btn.btn-sm.btn-outline-danger', {
              onclick: () => {
                this.changeAccessPointState('BLOCKED')
              }
            }, m('i.fas.fa-lock')),
            m('button.mx-1.btn.btn-sm.btn-outline-success', {
              onclick: () => {
                this.changeAccessPointState('UNBLOCKED')
              }
            }, m('i.fas.fa-lock-open'))
          ] : m('button.btn.btn-sm.btn-outline-secondary', {
            onclick: () => {
              this.changeAccessPointState('NORMAL')
            }
          }, 'Дежурный')
      ]),
      m('.w-100'),
      m('.col-auto.shadow.pulling-loop', m('i.fas.fa-caret-down'), m('.line-striped')),
    ])))
  }

  shortTitleTrend(point_uuid, side_from) {
    let string_side_from = `Из ${side_from}`
    let fontSize = 1
    if (this.mnemonicFromA && this.propsAccessPoint.side_a_terra === side_from) {
      string_side_from = this.mnemonicFromA
    }
    if (this.mnemonicFromB && this.propsAccessPoint.side_b_terra === side_from) {
      string_side_from = this.mnemonicFromB
    }
    if (string_side_from.length > 20) fontSize = 0.8
    if (string_side_from.length > 25) {
      fontSize = 0.75
      string_side_from = `${string_side_from.slice(0, 25)}...`
    }

    return [
      m('.col', { style: `font-size: ${fontSize}rem` }, string_side_from),
    ]
  }

  createSmallCard(employee_event) {
    const cssClass_footerStatus = employee_event.event && employee_event.event.text_class ? `.${employee_event.event.text_class}` : '.card-footer-default'
    return m(`.card.card-security-small.shadow.mb-2${this.countCol > 2 ? '.short-card' : ''}`, [
      m('.card-top-plank.add-label-out',
        m('.label-out-bottom-right', [
          m('.angle'),
          m('span', DateTime.fromMillis(employee_event.event.timestamp).toFormat('HH:mm'))
        ])),
      m('.card-body.py-0', [
        m('.row', [
          m('.col-6.persone-photo-col', {
            class: this.countCol > 2 ? 'many-points' : ''
          },
          employee_event && employee_event.image_data ? m('.persone-photo', m('img.img-fluid', { src: employee_event.image_data })) : m('.persone-photo.no-photo')),
          m('.col-6.py-1',
            m('.row.persone-container', m('.col', employee_event.employee ? m('p.persone-name.mb-1', m(`span${this.countCol > 2 ? '.text-nowrap' : ''}`, employee_event.employee.full_name)) : null)),
            m('.row', this.shortTitleTrend(employee_event.event.access_point_uuid, employee_event.event.from)))
        ]),
      ]),
      m(`.card-footer.card-footer-status${cssClass_footerStatus}`, m('.row.row-status.no-gutters', m(`${this.countCol > 2 ? '.col' : '.col-xl-6'}`, employee_event.event.type))),
    ])
  }

  view() {
    return this.propsAccessPoint ? m(`.${this.widthCol}`, {
      style: `order: ${this.propsAccessPoint.order}`
    }, [
      this.AccessPointName(),
      m('.row', [
        m('.w-100'),
        m('.w-100.mb-3'),
        m('.col-12', this.employees_events_ ? this.employees_events_.map(employee_event => this.createSmallCard(employee_event)) : null)
      ])
    ]) : ''
  }
}
