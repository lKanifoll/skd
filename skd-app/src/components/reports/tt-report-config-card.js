'use strict'
import m from 'mithril'
import TtReportConfig from '../../models/tt-report-config'
import Status from '../status'
import genUuid from 'uuid/v1'
import ConfirmDialog from '../confirm-dialog'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import DateTimeInput from '../journal/date-time-input'
import DurationInput from '../date-time/duration-input'
import { DateTime, Duration } from 'luxon'

const PERIODS = [{ id: 'prev_day',   name: 'За вчера' },          { id: 'day',   name: 'За сегодня' },
                 { id: 'prev_week',  name: 'За прошлую неделю' }, { id: 'week',  name: 'За текущую неделю' },
                 { id: 'prev_month', name: 'За прошлый месяц' },  { id: 'month', name: 'За текущий месяц' }]

export default class TtReportConfigCard {
  constructor() {
    this.id_ = genUuid()
    this.config_ = new TtReportConfig()
    this.status_ = new Status()
    this.createForm_ = false
    this.deleteDialog_ = m('div')
    this.confirmDialog_ = new ConfirmDialog()
  }

  oninit(vnode) {
    this.config_ = vnode.attrs.config || new TtReportConfig()
    this.createForm_ = vnode.attrs.create_form || false
    this.dirs_ = vnode.attrs.dirs,
    this.props_ = vnode.attrs.staff_props
    this.onDeleted_ = vnode.attrs.on_deleted || (() => {})
    this.onCreated_ = vnode.attrs.on_created || (() => {})
  }

  oncreate() {
    m.mount(document.getElementById('tt_report_config_card_status_' + this.id_), this.status_)
  }

  onupdate(vnode) {
    if (vnode.attrs.config !== this.config_ || this.createForm_ !== vnode.attrs.create_form ||
        this.props_ !== vnode.attrs.staff_props || this.dirs_ !== vnode.attrs.dirs) {
      this.oninit(vnode)
      m.redraw()
    }

    this.onDeleted_ = vnode.attrs.on_deleted || (() => {})
    this.onCreated_ = vnode.attrs.on_created || (() => {})
  }

  onError(err, dsc = 'Ошибка') {
    if (err.status === 401) { return m.route.set('/login', { redirect: '/reports/tt_report_configs' }) }
    this.status_.error = `${dsc}: ${err.message}`
  }

  onSave() {
    m.render(document.getElementById(this.config_.uuid + '_save_btn'), m('.spinner-grow.spinner-grow-sm'))

    this.config_.save()
      .then(() => {
        const element = document.getElementById(this.config_.uuid + '_save_btn')
        if (element) { m.render(element, m('i.far.fa-save')) }
      })
      .catch(err => {
        const element = document.getElementById(this.config_.uuid + '_save_btn')
        if (element) { m.render(element, m('i.far.fa-save')) }
        this.onError(err, 'Ошибка при сохранении конфигурации')
      })
  }

  onDelete() {
    m.render(document.getElementById(this.config_.uuid + '_delete_btn'), m('.spinner-grow.spinner-grow-sm'))

    this.config_.delete()
      .then(() => this.onDeleted_(this.config_))
      .catch(err => {
        const element = document.getElementById(this.config_.uuid + '_delete_btn')
        if (element) { m.render(element, m('i.fas.fa-trash-alt')) }
        this.onError(err, 'Ошибка при удалении конфигурации')
      })
  }

  onCreate() {
    this.config_.create()
      .then(() => this.onCreated_(this.config_))
      .catch(err => this.onError(err, 'Ошибка при добавлении новой конфигурации'))
  }

  view() {
    return m('form.card.shadow', { onsubmit: event => { event.preventDefault(); this.createForm_ ? this.onCreate() : this.onSave(this.config_) } }, [
      m('.card-header.d-flex.align-items-center',[
        m('h4.flex-grow-1', this.config_.name),
        this.createForm_ ? [
          m('button.btn.btn-outline-success', { id: this.config_.uuid + '_create_btn', type: 'submit' }, m('i.fas.fa-plus'))
        ] : [
          m('button.btn.btn-outline-dark.mr-1', { id: this.config_.uuid + '_save_btn', type: 'submit' }, m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', {
              id: this.config_.uuid + '_delete_btn', type: 'button',
              // onclick: this.onDelete.bind(this, this.config_)
              onclick: () => {
                this.deleteDialog_ = m(ConfirmDialog, {
                  question: `Отчет ${this.config_.name} будет удалён. Продолжить?`,
                  on_confirm_cb: () => { this.onDelete(); this.deleteDialog_ = null },
                  on_cancel_cb: () => this.deleteDialog_ = null,
                  id: 'deleteDialog'
                })
              }
            },
            m('i.fas.fa-trash-alt')
          )
        ]
      ]),
      m('.card-body', [
        m('#tt_report_config_card_status_' + this.id_),

        // Name
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Имя')),
          m('input.form-control', {
            type: 'text',
            value: this.config_.name,
            oninput: m.withAttr('value', value => this.config_.name = value)
          })
        ]), // Name

        // Period
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Период')),
          m('select.custom-select', {
            value: this.config_.period,
            onchange: m.withAttr('value', value => this.config_.period = value)
          }, PERIODS.map(period => m('option', { key: period.id, value: period.id, selectd: this.config_.period === period.id }, period.name))),
        ]), // Period

        // Work start
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Начало рабочего дня')),
          m(DateTimeInput, {
            mode: 'time',
            date_time: DateTime.fromFormat(this.config_.work_start_time, 'HH:mm'),
            on_change: dt => this.config_.work_start_time = dt.toFormat('HH:mm')
          })
        ]),

        // Work end
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Окончание рабочего дня')),
          m(DateTimeInput, {
            mode: 'time',
            date_time: DateTime.fromFormat(this.config_.work_end_time, 'HH:mm'),
            on_change: dt => this.config_.work_end_time = dt.toFormat('HH:mm')
          })
        ]),

        // Work day length
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Длительность рабочего дня')),
          m(DurationInput, {
            duration: Duration.fromObject({ minutes: this.config_.work_day_length_min }),
            on_change: duration => this.config_.work_day_length_min = duration.as('minutes') })
        ]),

        m('h5.card-title.mt-4', 'Определение входа/выхода'),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: this.config_.unused_terras, selected_items: this.config_.outer_zones, label: 'Внешние зоны' })),
        // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: this.config_.unused_terras, selected_items: this.config_.inner_zones, label: 'Внутренние зоны' })),

        // Staff filter
        m('h5.card-title', 'Фильтровать по персоналу'),
        m(StaffFilter, {
          props: this.props_,
          dirs: this.dirs_,
          filter: this.config_.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => this.config_.staff_filter = filter
        }),

        !this.createForm_ ?
          m('button.btn.btn-outline-success.btn-block.mt-4', {
            type: 'button',
            onclick: () => m.route.set('/reports/period_tt_report', { config: this.config_.uuid }),
          }, 'Перейти к формированию отчёта') : null
      ]), // card-body
      this.deleteDialog_
    ]) // form
  }
}
