'use strict'
import m from 'mithril'
import TtReportConfig from '../../models/tt-report-config'
import Status from '../status'
import genUuid from 'uuid/v1'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'

const PERIODS = [{ id: 'prev_day', name: 'За вчера' }, { id: 'day', name: 'За сегодня' },
                 { id: 'prev_week', name: 'За прошлую неделю' }, { id: 'week', name: 'За текущую неделю' },
                 { id: 'prev_month', name: 'За прошлый месяц' }, { id: 'month', name: 'За текущий месяц' }]

export default class TtReportConfigCard {
  constructor() {
    this.id_ = genUuid()
    this.config_ = new TtReportConfig()
    this.status_ = new Status()
    this.createForm_ = false
  }

  oninit(vnode) {
    this.config_ = vnode.attrs.config || new TtReportConfig()
    this.createForm_ = vnode.attrs.create_form || false
    this.dirs_ = vnode.attrs.dirs,
    this.props_ = vnode.attrs.staff_props
  }

  oncreate() {
    m.mount(document.getElementById('tt_report_config_card_status_' + this.id_), this.status_)
  }

  onupdate(vnode) {
    if (vnode.attrs.config !== this.config_ || this.createForm_ !== vnode.attrs.create_form ) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  onError() {
    // this.status_.error =
  }

  onSave() {

  }

  onDelete() {

  }

  onCreate() {

  }

  view() {
    return m('form.card.shadow', [
      m('.card-header', m('h5', this.config_.name)),
      m('.card-body', [
        m('#tt_report_config_card_status_' + this.id_),

        // Name
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя')),
          m('input.form-control', {
            type: 'text',
            value: this.config_.name,
            oninput: m.withAttr('value', value => this.config_.name = value)
          })
        ]), // Name

        // Period
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('.input-group-text', 'Период')),
          m('select.custom-select', {
            value: this.config_.period,
            onchange: m.withAttr('value', value => this.config_.period = value)
          }, PERIODS.map(period => m('option', { key: period.id, value: period.id, selectd: this.config_.period === period.id }, period.name))),
        ]), // Period

        m('h5.card-title', 'Определение входа/выхода'),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: this.config_.unused_terras, selected_items: this.config_.outer_zones, label: 'Внешние зоны' })),
        // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: this.config_.unused_terras, selected_items: this.config_.inner_zones, label: 'Внутренние зоны' })),

        // Staff filter
        m('h5.card-title', 'Фильтровать по персоналу'),
        m('.mb-4', m(StaffFilter, {
          props: this.props_,
          dirs: this.dirs_,
          filter: this.config_.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => this.config_.staff_filter = filter
        }))
      ]) // card-body
    ]) // form
  }
}
