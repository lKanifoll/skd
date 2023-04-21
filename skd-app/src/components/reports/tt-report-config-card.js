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
// import NumberInput from '../common/controls/number-input'

const PERIODS = [
  { id: 'prev_day', name: 'За вчера' }, { id: 'day', name: 'За сегодня' },
  { id: 'prev_week', name: 'За прошлую неделю' }, { id: 'week', name: 'За текущую неделю' },
  { id: 'prev_month', name: 'За прошлый месяц' }, { id: 'month', name: 'За текущий месяц' }
]

export default class TtReportConfigCard {
  constructor() {
    this.id_ = genUuid()
    this.config_ = new TtReportConfig()
    this.status_ = new Status()
    this.createForm_ = false
    this.deleteDialog_ = m('div')

    this.proccess_ = null
    this.icon_ = {
      save: m('i.far.fa-save'),
      delete: m('i.fas.fa-trash-alt'),
      spiner: m('.spinner-grow.spinner-grow-sm')
    }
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

  onError(err, dsc = 'Ошибка') {
    if (err.status === 401) { m.route.set('/login', { redirect: '/reports/tt_report_configs' }); return }
    this.status_.error = `${dsc}: ${err.message}`
  }

  onSave() {
    this.proccess_ = 'onSave'
    if (this.config_.inner_zones && (this.config_.outer_zones.length === 0 || this.config_.inner_zones.length === 0)) {
      if (this.config_.inner_zones.length === 0) {
        document.getElementById(`inner_select${this.config_.uuid}`).focus()
      } if (this.config_.outer_zones.length === 0) {
        document.getElementById(`outer_select${this.config_.uuid}`).focus()
      }

      this.proccess_ = null
      return
    }
    this.config_.save()
      .then(() => {

      })
      .catch(err => {
        this.onError(err, 'Ошибка при сохранении конфигурации')
      })
      .finally(() => {
        this.proccess_ = null
      })
  }

  onDelete() {
    this.proccess_ = 'onDelete'

    this.config_.delete()
      .then(() => {
        this.proccess_ = null
        this.onDeleted_(this.config_)
      })
      .catch(err => {
        this.proccess_ = null
        this.onError(err, 'Ошибка при удалении конфигурации')
      })
  }

  onCreate() {
    if (this.config_.inner_zones && (this.config_.outer_zones.length === 0 || this.config_.inner_zones.length === 0)) {
      if (this.config_.inner_zones.length === 0) {
        document.getElementById(`inner_select${this.config_.uuid}`).focus()
      } if (this.config_.outer_zones.length === 0) {
        document.getElementById(`outer_select${this.config_.uuid}`).focus()
      }

      this.proccess_ = null
      return
    }
    this.config_.create()
      .then(() => this.onCreated_(this.config_))
      .catch(err => this.onError(err, 'Ошибка при добавлении новой конфигурации'))
  }

  calcutateWorkEnd() {
    const start = DateTime.fromFormat(this.config_.work_start_time, 'HH:mm')
    const dayLength = Duration.fromObject({ minutes: this.config_.work_day_length_min })
    let end = start.plus(dayLength)
    if (this.config_.lunch_calc_day_end) {
      end = end.plus({ minutes: this.config_.lunch_break })
    }
    this.config_.work_end_time = end.toFormat('HH:mm')
  }

  view() {
    return m('form.card.shadow', { onsubmit: event => { event.preventDefault(); if (this.createForm_) { this.onCreate() } else { this.onSave(this.config_) } } }, [
      m('.card-header.d-flex.align-items-center', [
        m('h4.flex-grow-1', this.config_.name),
        this.createForm_ ? [
          m('button.btn.btn-outline-success', { id: `${this.config_.uuid}_create_btn`, type: 'submit' }, m('i.fas.fa-plus'))
        ] : [
          m('button.btn.btn-outline-dark.mr-1', { type: 'submit' }, this.proccess_ !== 'onSave' ? this.icon_.save : this.icon_.spiner),
          m('button.btn.btn-outline-danger', {
            type: 'button',
            onclick: () => {
              this.deleteDialog_ = m(ConfirmDialog, {
                question: `Отчет ${this.config_.name} будет удалён. Продолжить?`,
                on_confirm_cb: () => { this.onDelete(); this.deleteDialog_ = null },
                on_cancel_cb: () => { this.deleteDialog_ = null },
                id: 'deleteDialog'
              })
            }
          }, this.proccess_ !== 'onDelete' ? this.icon_.delete : this.icon_.spiner)
        ]
      ]),
      m('.card-body', [
        m(`#tt_report_config_card_status_${this.id_}`),

        // Name
        m(TextInput, {
          model: this.config_,
          model_prop: 'name',
          css_class: 'mb-1',
          name: 'Имя'
        }),

        // Period
        m(SelectInput, {
          model: this.config_,
          model_prop: 'period',
          name: 'Период',
          css_class: 'mb-1',
          options: PERIODS.map(period => ({ name: period.name, value: period.id }))
        }),

        // Work start
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Начало рабочего дня')),
          m(DateTimeInput, {
            mode: 'time',
            date_time: DateTime.fromFormat(this.config_.work_start_time, 'HH:mm'),
            on_change: dt => { this.config_.work_start_time = dt.toFormat('HH:mm'); this.calcutateWorkEnd().bind(this) }
          })
        ]),
        // Work day length
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Длительность рабочего дня')),
          m(DurationInput, {
            duration: Duration.fromObject({ minutes: this.config_.work_day_length_min }),
            on_change: duration => { this.config_.work_day_length_min = duration.as('minutes'); this.calcutateWorkEnd().bind(this) }
          })
        ]),
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('.input-group-text', 'Длительность обеденного перерыва')),
          m('input.form-control ', {
            type: 'number',
            min: 30,
            max: 120,
            model: this.config_,
            model_prop: 'lunch_break',
            value: this.config_.lunch_break,
            placeholder: 'мин',
            onchange: this.calcutateWorkEnd.bind(this),
            oninput: evt => { this.config_.lunch_break = evt.target.value },
            required: this.config_.lunch_break_mode,
            class: this.config_.lunch_break_mode && !this.config_.lunch_break ? 'is-invalid' : ''
          })]),
        m('.input-group.mb-1', [m('input.mr-1', {
          model: this.config_,
          model_prop: 'lunch_calc_day_end',
          type: 'checkbox',
          checked: this.config_.lunch_calc_day_end,
          id: `lunch_calc_day_end_${this.config_.uuid}`,
          onchange: event => {
            if (event.target.checked) {
              this.config_.lunch_calc_day_end = true
            } else {
              this.config_.lunch_calc_day_end = false
            }
            this.calcutateWorkEnd()
          }
        }),
        m('label', {
          for: `lunch_calc_day_end_${this.config_.uuid}`,
          style: 'margin-bottom: 0;'
        },
        'Учитывать обед в расчете конца рабочего дня')]),
        // Work end
        // m('.input-group.mb-1', [
        //   m('.input-group-prepend', m('.input-group-text', 'Окончание рабочего дня')),
        // m(DateTimeInput, {
        //   mode: 'time',
        //   date_time: DateTime.fromFormat(this.config_.work_end_time, 'HH:mm'),
        //   on_change: dt => { this.config_.work_end_time = dt.toFormat('HH:mm') }
        // })
        // ]),
        m(TextInput, {
          model: this.config_,
          model_prop: 'work_end_time',
          css_class: 'mb-1',
          name: 'Окончание рабочего дня',
          disabled: true
        }),
        m('h5.card-title.mt-4', ['Определение входа/выхода ',
          this.config_.use_zones && (this.config_.outer_zones.length !== 0 || this.config_.inner_zones.length !== 0) ? m('button.btn.btn-light.mb-1.ml-1', {
            type: 'button',
            title: 'Поменять местами зоны',
            onclick: () => {
              const tempOut = this.config_.outer_zones.slice()
              const tempIn = this.config_.inner_zones.slice()
              this.config_.outer_zones.splice(0, this.config_.outer_zones.length)
              this.config_.outer_zones.push(...tempIn)
              this.config_.inner_zones.splice(0, this.config_.inner_zones.length)
              this.config_.inner_zones.push(...tempOut)
            }
          }, m('i.fas.fa-exchange-alt')) : null]),
        m('.input-group.mb-3', [m('input.mr-1', {
          model: this.config_,
          model_prop: 'use_zones',
          type: 'checkbox',
          checked: this.config_.use_zones,
          id: `use_zones_${this.config_.uuid}`,
          disabled: this.config_.count_time_mode,
          onchange: event => {
            if (event.target.checked) {
              this.config_.use_zones = true
            } else {
              this.config_.use_zones = false
            }
          }
        }),
        m('label', {
          for: `use_zones_${this.config_.uuid}`,
          style: `margin-bottom: 0; ${this.config_.count_time_mode ? 'color: #6c757d;' : ''}`
        },
        'Учитывать зоны')]),

        // Select outer zones
        this.config_.use_zones ? m('.mb-2', m(ZonesSelect, {
          items: this.config_.unused_terras,
          selected_items: this.config_.outer_zones,
          label: 'Внешние зоны',
          validate: this.config_.use_zones,
          id: `outer_select${this.config_.uuid}`
        })) : null,
        // Select inner zones
        this.config_.use_zones ? m('.mb-4', m(ZonesSelect, {
          items: this.config_.unused_terras,
          selected_items: this.config_.inner_zones,
          label: 'Внутренние зоны',
          validate: this.config_.use_zones,
          id: `inner_select${this.config_.uuid}`
        })) : null,

        // Staff filter
        m('h5.card-title', 'Фильтровать по персоналу'),
        m(StaffFilter, {
          props: this.props_,
          dirs: this.dirs_,
          filter: this.config_.staff_filter,
          on_error: this.onError.bind(this),
          on_change: filter => { this.config_.staff_filter = filter }
        }),

        m('h5.card-title.mt-4', 'Настройка расчетов'),
        m('.switch', [
          m('.input-group.mb-1', [m('input.mr-1', {
            model: this.config_,
            model_prop: 'count_time_mode',
            type: 'checkbox',
            checked: this.config_.count_time_mode,
            id: `pairs_count_${this.config_.uuid}`,
            onchange: event => {
              if (event.target.checked) {
                this.config_.count_time_mode = true
                this.config_.use_zones = true
              } else {
                this.config_.count_time_mode = false
              }
            }
          }),
          m('label', { for: `pairs_count_${this.config_.uuid}`, style: 'margin-bottom: 0' }, 'Учитывать проходы в течении дня')]),

          m('.input-group.mb-1', [m('input.mr-1', {
            model: this.config_,
            model_prop: 'lunch_break_mode',
            type: 'checkbox',
            checked: this.config_.lunch_break_mode,
            id: `lunch_break_toggle_${this.config_.uuid}`,
            onchange: event => {
              if (event.target.checked) {
                this.config_.lunch_break_mode = true
              } else {
                this.config_.lunch_break_mode = false
              }
            }
          }),
          m('label', { for: `lunch_break_toggle_${this.config_.uuid}`, style: 'margin-bottom: 0' }, 'Учитывать перерыв на обед')]),
        ]),

        !this.createForm_
          ? m('button.btn.btn-outline-success.btn-block.mt-4', {
            type: 'button',
            onclick: () => m.route.set('/reports/period_tt_report', { config: this.config_.uuid }),
          }, 'Перейти к формированию отчёта')
          : null
      ]), // card-body
      this.deleteDialog_
    ]) // form
  }
}
