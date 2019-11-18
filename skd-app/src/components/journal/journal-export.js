'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from './date-time-input'
import Status from '../status'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffProperty from '../../models/staff-property'

export default class JournalExport {
  constructor() {
    this.onDaily()
    this.status_ = new Status()

    this.points_ = []
    this.filterPoints_ = []
    this.point_ = null

    this.props_ = []
    this.filterProps_ = []
  }

  oninit() {
    const from = m.route.param('from')
    const to = m.route.param('to')
    if (from) { this.from_ = DateTime.fromMillis(parseInt(from, 10)) }
    if (to) { this.to_ = DateTime.fromMillis(parseInt(to, 10)) }
  }

  oncreate() {
    m.mount(document.getElementById('journal_export_status'), this.status_)

    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points
        if (points.length) { this.point_ = points[0] }

      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/journal/export/?from=' + this.from_.toMillis().toString() + '&to=' + this.to_toMillis().toString() }) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    m.mount(document.getElementById('journal_export_status'), null)
  }

  onExport() {

  }

  onDaily() {
    this.from_ = DateTime.local().startOf('day')
    this.to_ = DateTime.local().endOf('day')
  }

  onWeekly() {
    this.from_ = DateTime.local().startOf('week')
    this.to_ = DateTime.local().endOf('day')
  }

  onMonthly() {
    this.from_ = DateTime.local().startOf('month')
    this.to_ = DateTime.local().endOf('day')
  }

  onAddPoint() {
    this.filterPoints_.push(this.point_)
    this.points_ = this.points_.filter(point => point.uuid !== this.point_.uuid)
    this.point_ = this.points_.length ? this.points_[0] : null
  }

  onRemovePoint(point) {
    this.filterPoints_ = this.filterPoints_.filter(item => item.uuid !== point.uuid)
    this.points_.unshift(point)
    this.point_ = this.points_[0]
  }

  view() {
    return m('journal_export', [
      m('#journal_export_status'),
      m('.card.shadow', [
        m('.card-header', m('h4', 'Экспорт событий')),
        m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onExport() } }, [

          m('.card-title.mt-2', m('h5', 'За период')),

          m('.form-inline', [
            // From
            m('.input-group.mb-1', { style: 'width: 300px' }, [
              m('.input-group-prepend', m('span.input-group-text', 'с')),
              m(DateTimeInput, { date_time: this.from_, on_change: dt => this.from_ = dt })
            ]),

            // To
            m('.input-group.mb-1.mr-4', { style: 'width: 300px' }, [
              m('.input-group-prepend', m('span.input-group-text', 'по')),
              m(DateTimeInput, { date_time: this.to_, on_change: dt => this.to_ = dt })
            ]),
            m('a.mr-2.mb-1', { href: '#', onclick: e => { e.preventDefault(); this.onDaily() } }, 'за день'),
            m('a.mr-2.mb-1', { href: '#', onclick: e => { e.preventDefault(); this.onWeekly() } }, 'за неделю'),
            m('a.mb-1', { href: '#', onclick: e => { e.preventDefault(); this.onMonthly() } }, 'за месяц')
          ]),

          m('.card-title.mt-2', m('h5', 'Фильтровать по точкам прохода')),

          // Access points filter
          m('ul.list-group.list-group-flush', [
            this.filterPoints_.length ?
              this.filterPoints_.map(point => m('li.list-group-item.d-flex.justify-content-between.align-items-center', { key: point.uuid }, [
                point.name,
                m('button.btn.btn-sm.btn-outline-danger', { type: 'button', onclick: this.onRemovePoint.bind(this, point) }, m('i.far.fa-trash-alt'))
              ])) :
              m('li.list-group-item', 'Все точки прохода')
          ]),

          m('.input-group.mb-1', { style: this.points_.length ? '' : 'display: none' }, [
            m('.input-group-prepend', m('button.btn.btn-outline-success', {
              type: 'button',
              onclick: () => this.onAddPoint()
            }, m('i.fas.fa-plus'))),
            m('select.custom-select', {
              value: this.point_ ? this.point_.uuid : '',
              oninput: m.withAttr('value', value => this.point_ = value ? this.points_.find(point => point.uuid === value) || null : null)
            }, [
              this.points_.map(point => m('option', { key: point.uuid, value: point.uuid, selected: this.point_ && this.point_.uuid === point.uuid }, point.name))
            ])
          ]),

          // Staff filter


          m('button.btn.btn-block.btn-outline-dark.mt-4', { type: 'submit' }, m('i.fas.fa-download'))
        ]) // form
      ]) // card
    ])
  }
}
