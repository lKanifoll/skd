import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import { DateTime, Duration } from 'luxon'
import TtReportConfig from '../../models/tt-report-config'
import Status from '../status'
import ConfirmDialog from '../common/confirm-dialog'
import ZonesSelect from './zones-select'
import StaffFilter from './staff-filter'
import DateTimeInput from '../date-time/date-time-input'
import DurationInput from '../date-time/duration-input'
import TextInput from '../common/controls/text-input'
import SelectInput from '../common/controls/select-input'
import Localized from '../../models/localiztion'

const localized = new Localized()
const PERIODS = [
  { id: 'prev_day', name: localized.globalPeriodPrevDay }, { id: 'day', name: localized.globalPeriodCurDay },
  { id: 'prev_week', name: localized.globalPeriodPrevWeek }, { id: 'week', name: localized.globalPeriodCurWeek },
  { id: 'prev_month', name: localized.globalPeriodPrevMounth }, { id: 'month', name: localized.globalPeriodCurMount }
]

export default class TtReportConfigCard {
  constructor() {
    this.localized_ = new Localized()
    this.id_ = genUuid()
    this.config_ = new TtReportConfig()
    this.status_ = new Status()
    this.createForm_ = false
    this.deleteDialog_ = m('div')
  }

  oninit(vnode) {
    this.config_ = vnode.attrs.config || new TtReportConfig()
    this.createForm_ = !!vnode.attrs.create_form
    this.dirs_ = vnode.attrs.dirs
    this.props_ = vnode.attrs.staff_props
    this.onDeleted_ = vnode.attrs.on_deleted || (() => {})
    this.onCreated_ = vnode.attrs.on_created || (() => {})
  }

  oncreate() {
    m.mount(document.getElementById(`tt_report_config_card_status_${this.id_}`), this.status_)
  }

  onupdate(vnode) {
    if (vnode.attrs.config !== this.config_ || this.createForm_ !== !!vnode.attrs.create_form
        || this.props_ !== vnode.attrs.staff_props || this.dirs_ !== vnode.attrs.dirs) {
      this.oninit(vnode)
      m.redraw()
    }

    this.onDeleted_ = vnode.attrs.on_deleted || (() => {})
    this.onCreated_ = vnode.attrs.on_created || (() => {})
  }

  onError(err, dsc = this.localized_.statusError) {
    if (err.status === 401) { m.route.set('/login', { redirect: '/reports/tt_report_configs' }); return }
    this.status_.error = `${dsc}: ${err.message}`
  }

  onSave() {
    m.render(document.getElementById(`${this.config_.uuid}_save_btn`), m('.spinner-grow.spinner-grow-sm'))

    this.config_.save()
      .catch(err => {
        this.onError(err, this.localized_.statusErrorSaveConfig)
      })
      .finally(() => {
        const element = document.getElementById(`${this.config_.uuid}_save_btn`)
        if (element) { m.render(element, m('i.far.fa-save')) }
      })
  }

  onDelete() {
    m.render(document.getElementById(`${this.config_.uuid}_delete_btn`), m('.spinner-grow.spinner-grow-sm'))

    this.config_.delete()
      .then(() => this.onDeleted_(this.config_))
      .catch(err => {
        const element = document.getElementById(`${this.config_.uuid}_delete_btn`)
        if (element) { m.render(element, m('i.fas.fa-trash-alt')) }
        this.onError(err, this.localized_.statusErrorDeleteConfig)
      })
  }

  onCreate() {
    this.config_.create()
      .then(() => this.onCreated_(this.config_))
      .catch(err => this.onError(err, this.localized_.statusErrorCreateConfig))
  }

  view() {
    return m('form.card.shadow', { onsubmit: event => { event.preventDefault(); if (this.createForm_) { this.onCreate() } else { this.onSave(this.config_) } } }, [
      m('.card-header.d-flex.align-items-center', [
        m('h4.flex-grow-1', this.config_.name),
        this.createForm_ ? [
          m('button.btn.btn-outline-success', { id: `${this.config_.uuid}_create_btn`, type: 'submit' }, m('i.fas.fa-plus'))
        ] : [
          m('button.btn.btn-outline-dark.mr-1', { id: `${this.config_.uuid}_save_btn`, type: 'submit' }, m('i.far.fa-save')),
          m('button.btn.btn-outline-danger', {
            id: `${this.config_.uuid}_delete_btn`,
            type: 'button',
            onclick: () => {
              this.deleteDialog_ = m(ConfirmDialog, {
                question: this.localized_.reportConfirmDelete.replace('#####', this.config_.name),
                on_confirm_cb: () => { this.onDelete(); this.deleteDialog_ = null },
                on_cancel_cb: () => { this.deleteDialog_ = null },
                id: 'deleteDialog'
              })
            }
          }, m('i.fas.fa-trash-alt'))
        ]
      ]),
      m('.card-body', [
        m(`#tt_report_config_card_status_${this.id_}`),

        // Name
        m(TextInput, {
          model: this.config_,
          model_prop: 'name',
          css_class: 'mb-1',
          name: this.localized_.reportNameLabel
        }),

        // Period
        m(SelectInput, {
          model: this.config_,
          model_prop: 'period',
          name: this.localized_.reportPeriodLabel,
          css_class: 'mb-1',
          options: PERIODS.map(period => ({ name: period.name, value: period.id }))
        }),

        // Work start
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', this.localized_.reportDayStartLabel)),
          m(DateTimeInput, {
            mode: 'time',
            date_time: DateTime.fromFormat(this.config_.work_start_time, 'HH:mm'),
            on_change: dt => { this.config_.work_start_time = dt.toFormat('HH:mm') }
          })
        ]),

        // Work end
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', this.localized_.reportDayEndLabel)),
          m(DateTimeInput, {
            mode: 'time',
            date_time: DateTime.fromFormat(this.config_.work_end_time, 'HH:mm'),
            on_change: dt => { this.config_.work_end_time = dt.toFormat('HH:mm') }
          })
        ]),

        // Work day length
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', this.localized_.reportDurationDay)),
          m(DurationInput, {
            duration: Duration.fromObject({ minutes: this.config_.work_day_length_min }),
            on_change: duration => { this.config_.work_day_length_min = duration.as('minutes') }
          })
        ]),

        m('h5.card-title.mt-4', this.localized_.reportSetEnterExit),

        // Select outer zones
        m('.mb-2', m(ZonesSelect, { items: this.config_.unused_terras, selected_items: this.config_.outer_zones, label: this.localized_.reportOuterSide })),
        // Select inner zones
        m('.mb-4', m(ZonesSelect, { items: this.config_.unused_terras, selected_items: this.config_.inner_zones, label: this.localized_.reportInnerSide })),

        // Staff filter
        m('h5.card-title', this.localized_.reportFilterStaff),
        m(StaffFilter, {
          props: this.props_,
          dirs: this.dirs_,
          filter: this.config_.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => { this.config_.staff_filter = filter }
        }),

        !this.createForm_
          ? m('button.btn.btn-outline-success.btn-block.mt-4', {
            type: 'button',
            onclick: () => m.route.set('/reports/period_tt_report', { config: this.config_.uuid }),
          }, this.localized_.reportButtonTo)
          : null
      ]), // card-body
      this.deleteDialog_
    ]) // form
  }
}
