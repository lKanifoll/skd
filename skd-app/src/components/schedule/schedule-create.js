import m from 'mithril'
import { DateTime } from 'luxon'
import jquery from 'jquery'
import ScheduleModel from '../../models/schedule'
import Status from '../status'
import TimePicker from '../date-time/time-picker'
import DateTimeInput from '../date-time/date-time-input'
import CustomDialog from '../common/custom-dialog'
import Localized from '../../models/localiztion'

const templates = ['5/2', '5/2 + сокращённая пятница', '2/2', '1/3', '']

export default class ScheduleCreate {
  constructor(vnode) {
    this.localized_ = new Localized()
    this.editForm_ = vnode.attrs.edit_form || false
    this.schedule_ = new ScheduleModel()
    this.init()
    this.dateNow_ = DateTime.local()
    this.template_ = templates[0]

    this.haveSelection_ = false
    this.status_ = new Status()

    this.selecting_ = false
    this.intervalsChanged_ = false

    this.onMouseUp_ = event => {
      if (event.button === 0) {
        if (this.selecting_) {
          this.selecting_ = false
          if (this.start_.year < this.selectedYear_) {
            this.start_ = this.start_.set({ year: this.selectedYear_ }).startOf('year')
          }
          if (this.stop_.year > this.selectedYear_) {
            this.stop_ = this.stop_.set({ year: this.selectedYear_ }).endOf('year')
          }
          m.redraw()
        } else if (this.haveSelection_ && event.target.closest('[schedule_calendar]') === null) {
          this.haveSelection_ = false
          m.redraw()
        }
      }
    }

    this.onClick_ = () => {
      if (this.dayDropdown_) {
        jquery(`#dt_${this.dayDropdown_}`).dropdown('hide')
        const element = document.getElementById(`td_${this.dayDropdown_}`)
        m.mount(element, null)
        const day = this.dayDropdownDate_.day
        m.mount(element, { view() { return day } })
        this.dayDropdown_ = null
        this.dayDropdownDate_ = null
        m.redraw()
      }
    }

    this.dayDropdown_ = null
    this.dayDropdownDate_ = null
    this.skipNextRedraw_ = false

    this.deleteDialog_ = {
      redirect: '/admin/schedules',
      header: this.localized_.scheduleConfirmDelete,
      body: null
    }
  }

  init() {
    this.selectedYear_ = this.schedule_.years[0]
    this.calendar_ = this.schedule_.getCalendar(this.selectedYear_)
    this.start_ = DateTime.local(this.selectedYear_)
    this.stop_ = DateTime.local(this.selectedYear_).endOf('year')
  }

  onbeforeupdate() {
    if (this.skipNextRedraw_) {
      this.skipNextRedraw_ = false
      return false
    }

    return true
  }

  oncreate() {
    m.mount(document.getElementById('schedule_status_container'), this.status_)
    document.addEventListener('mouseup', this.onMouseUp_)
    document.addEventListener('click', this.onClick_)

    if (this.editForm_) {
      ScheduleModel.load(m.route.param('uuid'))
        .then(schedule => {
          this.schedule_ = schedule
          this.init()
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login'); return }
          this.status_.error = err.message
        })
    }

    for (let i = 0; i < 4; ++i) {
      this.schedule_.access_intervals[i.toString()].forEach((_interval, idx) => {
        jquery(`#schedule_from_input_${i}_${idx}`).on('shown.bs.dropdown', () => m.redraw())
        jquery(`#schedule_to_input_${i}_${idx}`).on('shown.bs.dropdown', () => m.redraw())
      })
    }
  }

  onremove() {
    document.removeEventListener('mouseup', this.onMouseUp_)
    document.removeEventListener('click', this.onClick_)
  }

  onupdate(vnode) {
    const edit = vnode.attrs.edit_form || false
    if (this.editForm_ !== edit) {
      this.editForm_ = edit
      this.schedule_ = new ScheduleModel()
      this.init()
      this.template_ = templates[0]
      this.haveSelection_ = false
      m.redraw()
    }

    if (this.intervalsChanged_) {
      this.intervalsChanged_ = false
      for (let i = 0; i < 4; ++i) {
        this.schedule_.access_intervals[i.toString()].forEach((_interval, idx) => {
          jquery(`#schedule_from_input_${i}_${idx}`).on('shown.bs.dropdown', () => m.redraw())
          jquery(`#schedule_to_input_${i}_${idx}`).on('shown.bs.dropdown', () => m.redraw())
        })
      }
    }
  }

  createWeekRow(date, month) {
    const relevanceDate = new Date().getFullYear()
    const days = [1, 2, 3, 4, 5, 6, 7]
    return m('tr', [
      days.map(() => {
        let cls = '', userDayType = false
        const dayType = this.calendar_[`${date.day}.${date.month}`]
        if (month !== date.month) {
          cls = 'text-muted text-center'
        } else {
          cls = 'text-center font-weight-bold'
          switch (dayType) {
            case '0': cls += ' text-danger'; break
            case '1': break
            case '2': cls += ' text-success'; break
            case '3': cls += ' text-primary'; break
            default: cls += ' text-attention'; userDayType = true; break
          }
        }
        if (relevanceDate > date.year) {
          cls += ' opacity-50'
        }
        if ((date >= this.start_) && (date <= this.stop_) && this.haveSelection_) {
          cls += ' table-info'
        }

        const savedDate = date
        const id = savedDate.month === month ? `${date.day}_${date.month}` : `${date.day}_${date.month}_${month}`

        const ret = m(`td#td_${id}`, {
          scope: 'col',
          class: cls,
          style: { cursor: 'pointer' },
          onmouseenter: () => {
            if (this.selecting_ && !this.stop_.equals(savedDate)) { this.stop_ = savedDate } else { this.skipNextRedraw_ = true }
          },
          onmousedown: event => {
            if (event.button === 0 && relevanceDate <= date.year) {
              this.haveSelection_ = true
              this.selecting_ = true
              this.start_ = savedDate; this.stop_ = savedDate
            }
          },
          onclick: event => {
            if (savedDate.month !== month || relevanceDate > date.year) { return }

            event.stopPropagation()
            this.onClick_()
            const element = document.getElementById(`td_${id}`)
            this.dayDropdown_ = id
            this.dayDropdownDate_ = savedDate
            m.mount(element, null)
            m.mount(element, {
              oncreate() { jquery(`#dt_${id}`).dropdown('show'); jquery(`#dt_${id}`).dropdown() },
              view: () => {
                const currentType = this.calendar_[`${savedDate.day}.${savedDate.month}`]
                const ddTypeDay = [
                  { type: '1', name: this.localized_.scheduleDayWork },
                  { type: '2', name: this.localized_.scheduleDayShort },
                  { type: '0', name: this.localized_.scheduleWeekend },
                  { type: '3', name: this.localized_.scheduleSpecial }
                ]

                if (userDayType) ddTypeDay.push({ type: dayType, name: this.localized_.staffUserTypeDay })
                return m(`.dropdown#dd_${id}`, [
                  m(`a#dt_${id}`, { 'data-toggle': 'dropdown', 'aria-expanded': 'false' }, savedDate.day),
                  m('.dropdown-menu.shadow-sm', [
                    ddTypeDay.map(item => m('.custom-control.custom-radio.mx-2', [
                      m('input.custom-control-input', {
                        type: 'radio',
                        checked: currentType === item.type,
                        id: `${id}_radio_${item.type}`
                      }),
                      m('lablel.custom-control-label', {
                        for: `${id}_radio_${item.type}`,
                        onclick: () => {
                          this.calendar_[`${savedDate.day}.${savedDate.month}`] = item.type
                          m.redraw()
                        }
                      }, item.name)
                    ]))
                  ])
                ]) // dropdown
              }
            })
          } // onclick
        }, date.day) // td

        date = date.plus({ days: 1 })
        return ret
      })
    ])
  }

  createMonth(month) {
    let date = DateTime.local(this.selectedYear_, month)
    const monthString = date.toLocaleString({ month: 'long' })

    const weeks = []
    date = date.minus({ days: date.weekday - 1 })
    for (;;) {
      weeks.push(this.createWeekRow(date, month))
      date = date.plus({ days: 7 })
      if (date.month > month || date.year > this.selectedYear_) { break }
    }
    return m('table.table.table-sm.table-borderless.w-25', { schedule_calendar: true }, [
      m('thead', m('tr', m('th', { colspan: '7' }, monthString))),
      m('tbody', weeks)
    ])
  }

  createCalendar() {
    const months = []
    for (let i = 1; i <= 12; ++i) {
      months.push(this.createMonth(i))
    }

    return m('.container', {
      style: { 'user-select': 'none', '-moz-user-select': 'none', '-ms-user-select': 'none' }
    }, m('.row', months.map((month, idx) => m('.col-3', { key: `month_${idx}`, style: 'min-width: 250px' }, month))))
  }

  createToolbox() {
    return m('template_toolbox', { schedule_calendar: true }, [
      m('.row.align-items-end', [
        m('.col-lg-5 col-xl-4', [
          m('.form-row', [
            m('label.label-xxl.col-form-label', [this.localized_.scheduleSetTypeDay]),
            m('.col-xl.mb-2.mb-xl-0',
              m('select#schedule-template.custom-select', {
                value: this.template_,
                oninput: m.withAttr('value', value => { this.template_ = value })
              }, [
                templates.map(template => m('option', {
                  key: `template_${template}`,
                  value: template,
                  selected: template === this.template_,
                }, template ? `${this.localized_.scheduleTemplate} ${template}` : this.localized_.scheduleCleanTemplate))
              ]))
          ]),
        ]),
        m('.col-lg-7.col-xl', [
          m('.form-row', [
            m('label.label-xxl.col-form-label', [this.localized_.scheduleSelectButton]),
            m('.col-md.mb-2.mb-xl-0', [
              // Date from
              m('#date-from.input-group.with-prepend', [
                m('.input-group-prepend', m('span.input-group-text', this.localized_.globalSetIntervalFromLabel)),
                m(DateTimeInput, {
                  date_time: this.start_,
                  mode: 'date',
                  on_change: dt => {
                    this.start_ = dt.year !== this.selectedYear_ ? dt.set({ year: this.selectedYear_ }) : dt
                    this.haveSelection_ = true
                  }
                })
              ]),
            ]),
            m('.col-md.mb-2.mb-xl-0', [
              // Date to
              m('#date-to.input-group.with-prepend', [
                m('.input-group-prepend', m('span.input-group-text', this.localized_.globalSetIntervalToLabel)),
                m(DateTimeInput, {
                  date_time: this.stop_,
                  mode: 'date',
                  on_change: dt => {
                    this.stop_ = dt.year !== this.selectedYear_ ? dt.set({ year: this.selectedYear_ }) : dt
                    this.haveSelection_ = true
                  }
                })
              ]),
            ]),
            m('.col-md-auto.mb-2.mb-xl-0', [
              m('button.btn.btn-outline-info', {
                disabled: !(this.start_.year >= this.dateNow_.year),
                onclick: () => {
                  if (this.start_.year >= this.dateNow_.year) {
                    if (this.start_.year < this.selectedYear_) {
                      this.start_ = this.start_.set({ year: this.selectedYear_ }).startOf('year')
                    }
                    if (this.stop_.year > this.selectedYear_) {
                      this.stop_ = this.stop_.set({ year: this.selectedYear_ }).endOf('year')
                    }
                    this.haveSelection_ = true
                  }
                }
              }, this.localized_.scheduleSelectButton),
            ])
          ])
        ]),
        m('.col-xl-auto', [
          m('button.btn.btn-outline-dark', {
            type: 'button',
            disabled: !(this.start_.year >= this.dateNow_.year),
            onclick: () => {
              if (this.start_.year >= this.dateNow_.year) { this.applyTemplate() }
            }
          }, this.localized_.globalButtonApply),
        ])
      ])
    ])
  }

  applyTemplate() {
    if (!this.haveSelection_) { return }

    let date = new DateTime(this.start_)
    let count = 0
    let work = true

    switch (this.template_) {
      case '':
        while (date <= this.stop_) {
          this.calendar_[`${date.day}.${date.month}`] = '1'
          date = date.plus({ days: 1 })
        }
        break
      case this.localized_.schedulePresetTemplate5_2:
        while (date <= this.stop_) {
          if (date.weekday === 6 || date.weekday === 7) {
            this.calendar_[`${date.day}.${date.month}`] = '0'
          } else {
            this.calendar_[`${date.day}.${date.month}`] = '1'
          }
          date = date.plus({ days: 1 })
        }
        break
      case this.localized_.schedulePresetTemplate5_2s:
        while (date <= this.stop_) {
          if (date.weekday === 6 || date.weekday === 7) {
            this.calendar_[`${date.day}.${date.month}`] = '0'
          } else if (date.weekday === 5) {
            this.calendar_[`${date.day}.${date.month}`] = '2'
          } else {
            this.calendar_[`${date.day}.${date.month}`] = '1'
          }
          date = date.plus({ days: 1 })
        }
        break
      case this.localized_.schedulePresetTemplate2_2:
        while (date <= this.stop_) {
          if (work) {
            this.calendar_[`${date.day}.${date.month}`] = '1'
          } else {
            this.calendar_[`${date.day}.${date.month}`] = '0'
          }

          ++count
          if (count === 2) {
            count = 0
            work = !work
          }
          date = date.plus({ days: 1 })
        }
        break
      case this.localized_.schedulePresetTemplate1_3:
        while (date <= this.stop_) {
          if (work) {
            this.calendar_[`${date.day}.${date.month}`] = '1'
          } else {
            this.calendar_[`${date.day}.${date.month}`] = '0'
          }

          ++count
          if (work === true) {
            count = 0
            work = false
          } else if (count === 3) {
            work = true
          }
          date = date.plus({ days: 1 })
        }
        break
      default: break
    }
  }

  copyYearTemplate(year) {
    const cloneCalendare = this.schedule_.getCalendar(year)
    let forCalendare = this.schedule_.getCalendar(year)
    let shiftDay = 0
    let tempDay

    if (!!cloneCalendare['29.2'] !== !!this.calendar_['29.2']) {
      if (cloneCalendare['29.2']) { // 29.2 => 1.3
        shiftDay = -1
        forCalendare = cloneCalendare
      } else { // 1.3 => 29.2
        shiftDay = 1
        forCalendare = this.calendar_
      }
    }
    const xday = DateTime.fromFormat('29.2', 'd.M')

    for (const day in forCalendare) {
      if (shiftDay !== 0) {
        tempDay = DateTime.fromFormat(day, 'd.M')

        if (tempDay.diff(xday, 'days') >= 0) {
          if (shiftDay > 0) {
            tempDay = tempDay.minus({ days: 1 })
            this.calendar_[`${tempDay.day}.${tempDay.month}`] = cloneCalendare[day]
          } else {
            tempDay = tempDay.plus({ days: 1 })
            this.calendar_[`${tempDay.day}.${tempDay.month}`] = cloneCalendare[day]
          }
        } else {
          this.calendar_[day] = cloneCalendare[day]
        }
      } else {
        this.calendar_[day] = cloneCalendare[day]
      }
    }
  }

  createSchedule() {
    let trueInterval = true
    this.status_.clear()

    for (const dayType in this.schedule_.access_intervals) {
      if (trueInterval && this.schedule_.access_intervals[dayType].length > 0) {
        trueInterval = this.schedule_.access_intervals[dayType].every(interval => DateTime.fromFormat(interval.from, 'H:mm') < DateTime.fromFormat(interval.to, 'H:mm'))
      }
    }

    if (this.schedule_.name) {
      if (trueInterval) {
        this.schedule_.create()
          .then(() => {
            this.status_.success = this.localized_.scheduleCreateSuccess.replace('#####', this.schedule_.name)
            // this.init()
            this.schedule_ = new ScheduleModel()
            this.calendar_ = this.schedule_.getCalendar(this.selectedYear_)
            this.haveSelection_ = false
          })
          .catch(err => {
            if (err.status === 401) { m.route.set('/login'); return }
            this.status_.error = `${this.localized_.scheduleSaveError}: ${err.message}`
          })
      } else {
        this.status_.error = this.localized_.scheduleIntervalInvalidFeedBack
      }
    } else {
      this.status_.error = this.localized_.scheduleNameInvalidFeedBack
    }
  }

  saveSchedule() {
    let trueInterval = true
    this.status_.clear()

    for (const dayType in this.schedule_.access_intervals) {
      if (trueInterval && this.schedule_.access_intervals[dayType].length > 0) {
        trueInterval = this.schedule_.access_intervals[dayType].every(interval => DateTime.fromFormat(interval.from, 'H:mm') < DateTime.fromFormat(interval.to, 'H:mm'))
      }
    }

    if (this.schedule_.name) {
      if (trueInterval) {
        this.schedule_.save()
          .then(() => {
            this.status_.success = this.localized_.scheduleCreateSuccess.replace('#####', this.schedule_.name)
          })
          .catch(err => {
            if (err.status === 401) { m.route.set('/login'); return }
            this.status_.error = `${this.localized_.scheduleSaveError}: ${err.message}`
          })
      } else {
        this.status_.error = this.localized_.scheduleIntervalInvalidFeedBack
      }
    } else {
      this.status_.error = this.localized_.scheduleNameInvalidFeedBack
    }
  }

  deleteSchedule() {
    try {
      this.status_.clear()
      this.schedule_.delete()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
      this.status_.error = err.message
    }
  }

  async showDeleteDialog() {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header.replace('#####', this.schedule_.name),
        confirmCb: async () => {
          await this.deleteSchedule()
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() },
        confirmRedirect: this.deleteDialog_.redirect
      }
    )
  }

  createSubmitControls() {
    let buttons
    if (this.editForm_) {
      buttons = [
        m('button.btn.btn-outline-dark.mr-2.mt-2', {
          type: 'button',
          onclick: () => { this.saveSchedule() }
        }, [`${this.localized_.scheduleButtonSave} ${this.schedule_.years.slice(-3)[0]}-${this.schedule_.years[this.schedule_.years.length - 1]} `, m('i.far.fa-save')]),
        m('button.btn.btn-outline-danger.mt-2', {
          type: 'button',
          onclick: () => { this.showDeleteDialog() }
        }, m('i.fas.fa-trash-alt'))
      ]
    } else {
      buttons = m('button.btn.btn-outline-success', {
        type: 'button',
        onclick: () => { this.createSchedule() }
      }, this.localized_.scheduleCreateButton)
    }

    return m('div', [
      m('.input-group.mb-2', [
        m('.input-group-prepend', m('span.input-group-text', this.localized_.scheduleNameLabel)),
        m('input.form-control', {
          type: 'text',
          value: this.schedule_.name,
          oninput: m.withAttr('value', value => { this.schedule_.name = value })
        })
      ]),
      buttons
    ])
  }

  createYearsPagination() {
    const relevanceDate = new Date().getFullYear()
    this.firstYear = this.schedule_.getFirstYear
    return [
      m('.row.justify-content-center.mb-2', [
        m('.col-auto', [
          m('nav', { 'aria-label': 'years pagination' },
            m('ul.pagination.pagination-lg.mb-1', { style: 'cursor: pointer' }, [
              this.schedule_.years.map(year => {
                if (year === this.selectedYear_) {
                  return m('li', {
                    class: year < relevanceDate ? 'page-item active opacity-50' : 'page-item active',
                    key: `year_${year}`
                  }, m('a.page-link', year))
                }
                return m('li.page-item', {
                  class: year < relevanceDate ? 'page-item opacity-50' : 'page-item',
                  key: `year_${year}`
                }, m('a.page-link', {
                  onclick: () => {
                    this.selectedYear_ = year
                    this.calendar_ = this.schedule_.getCalendar(year)
                    this.start_ = this.start_.set({ year: this.selectedYear_ })
                    this.stop_ = this.stop_.set({ year: this.selectedYear_ })
                  }
                }, year))
              }) // map
            ])), // ul
          m('.dropdown.w-100', [
            // m('button#doCopyYearButton.btn.btn-block.btn-outline-info.dropdown-toggle', {
            //   title: 'Копировать день в день',
            //   type: 'button',
            //   disabled: (this.start_.year >= this.dateNow_.year) ? false : true,
            //   'data-toggle': 'dropdown',
            //   'aria-haspopup': 'true',
            //   'aria-axpanded': false
            // }, 'Копировать другой год'),
            m('.dropdown-menu', { 'aria-labeledby': 'doCopyYearButton' },
              this.schedule_.years.map(year => {
                let classItem, disableItem
                if (year === this.selectedYear_) {
                  classItem = ' disabled'
                  disableItem = true
                } else {
                  classItem = ''
                  disableItem = false
                }
                return m(`a.dropdown-item${classItem}`, {
                  role: 'button',
                  disabled: disableItem,
                  onclick: event => {
                    event.stopPropagation()
                    this.copyYearTemplate(year)
                  }
                }, year)
              }))
          ])
        ])
      ])
    ]
  }

  createIntervals(dayType, color) {
    return m('div', [
      this.schedule_.access_intervals[dayType].map((interval, idx) => {
        const DT_from = DateTime.fromFormat(interval.from, 'H:mm')
        const DT_to = DateTime.fromFormat(interval.to, 'H:mm')
        const alert_class = DT_from >= DT_to ? '.is-invalid' : ''
        return m('.mb-2.d-flex.flex-nowrap', { key: `interval_${dayType}_${idx}` }, [
          // From time
          m('.input-group.d-flex.flex-nowrap.mr-md-2', [
            m(`.dropdown#schedule_from_input_${dayType}_${idx}.flex-grow-1.flex-shrink-1`, [
              m(`input.form-control${alert_class}`, {
                type: 'text',
                value: interval.from,
                'data-toggle': 'dropdown',
                readonly: true
              }),
              m('.dropdown-menu.py-0', {
                onclick: event => {
                  event.stopPropagation()
                }
              }, m(TimePicker, {
                date_time: DT_from,
                has_limit: true,
                max_date_time: DT_to,
                on_selected_cb: dt => { this.schedule_.access_intervals[dayType][idx].from = dt.toFormat('H:mm') }
              }))
            ]),
          ]),
          m('span.input-group-text.mr-md-2', '-'),
          // To time
          m('.input-group', [
            m(`.dropdown#schedule_to_input_${dayType}_${idx}.flex-grow-1.flex-shrink-1`, [
              m(`input.form-control.rounded-left-0${alert_class}`, {
                type: 'text',
                value: interval.to,
                'data-toggle': 'dropdown',
                readonly: true
              }),

              m('.dropdown-menu.py-0', {
                onclick: event => event.stopPropagation()
              }, m(TimePicker, {
                date_time: DT_to,
                has_limit: true,
                min_date_time: DT_from,
                on_selected_cb: dt => {
                  if (dt.hour === 0 && dt.minute === 0) {
                    this.schedule_.access_intervals[dayType][idx].to = '24:00'
                  } else {
                    this.schedule_.access_intervals[dayType][idx].to = dt.toFormat('H:mm')
                  }
                }
              }))
            ]),
          ]),
          m('button.btn.btn-outline-danger.btn.ml-1', {
            style: DateTime.fromFormat(interval.to, 'H:mm').diff(DateTime.fromFormat(interval.from, 'H:mm')).milliseconds > 0 ? 'display: none' : 'display: inline-block',
            title: this.localized_.scheduleButtonDefaultValue,
            type: 'button',
            onclick: () => {
              this.schedule_.access_intervals[dayType][idx].from = '9:00'
              this.schedule_.access_intervals[dayType][idx].to = '17:00'
            }
          }, m('i.fas.fa-redo-alt')),
          m('button.btn.btn-outline-danger.btn.ml-1', {
            type: 'button',
            onclick: () => {
              this.schedule_.removeInterval(dayType, idx)
              this.intervalsChanged_ = true
            }
          }, m('i.fas.fa-trash-alt'))
        ]) // input-group
      }),
      m(`button.btn.btn-outline-${color}.btn-block`, {
        title: this.localized_.scheduleAddInterval,
        type: 'button',
        onclick: () => {
          const intervals = this.schedule_.access_intervals[dayType]
          intervals.push({ from: '9:00', to: '17:00' })
          this.intervalsChanged_ = true
        }
      }, m('i.fa.fa-plus'))
    ])
  }

  view() {
    jquery('#schedule_side').on('show.bs.collapse', () => {
      m.render(document.getElementById('#schedule_side_ctl'), [
        m('i.fa.fa-angle-double-up'), ` ${this.localized_.scheduleExtProps} `, m('i.fa.fa-angle-double-up')
      ])
    })
    jquery('#schedule_side').on('hide.bs.collapse', () => {
      m.render(document.getElementById('#schedule_side_ctl'), [
        m('i.fa.fa-angle-double-down'), ` ${this.localized_.scheduleExtProps} `, m('i.fa.fa-angle-double-down')
      ])
    })

    return m('schedule_create', [
      m('#schedule_status_container'),
      m('.bg-light.px-3.py-2.mb-4', this.createToolbox()),
      m('.row', [
        m('.col-md-4', [
          m('.card.mb-2', { schedule_calendar: true }, m('.card-body', this.createSubmitControls())),
          // Work days
          m('.card.border-dark.mb-2', { schedule_calendar: true }, [
            m('.card-header', this.localized_.scheduleAccessFullTime),
            m('.card-body#schedule_intervals_1_card', this.createIntervals('1', 'dark'))
          ]),
          // Short days
          m('.card.border-success.mb-2.text-success', { schedule_calendar: true }, [
            m('.card-header', this.localized_.scheduleAccessShortTime),
            m('.card-body#schedule_intervals_2_card', this.createIntervals('2', 'success'))
          ]),
          m('#schedule_side.collapse', {
          }, [
            // Holydays
            m('.card.border-danger.mb-2.text-danger', { schedule_calendar: true }, [
              m('.card-header', this.localized_.scheduleAccessWeekend),
              m('.card-body#schedule_intervals_0_card', this.createIntervals('0', 'danger'))
            ]),
            // Custom
            m('.card.border-primary.mb-2.text-primary', { schedule_calendar: true }, [
              m('.card-header', this.localized_.scheduleAccessSpecialDay),
              m('.card-body#schedule_intervals_3_card', this.createIntervals('3', 'primary'))
            ])
          ]),
          m('button.btn.btn-link.btn-block.text-dark.collapsed', {
            type: 'button',
            id: '#schedule_side_ctl',
            'data-toggle': 'collapse',
            'data-target': '#schedule_side',
            'aria-controls': 'schedule_side',
            'aria-expanded': 'false',
            onclick: () => { jquery('#schedule_side').collapse('toggle') }
          },
          m('i.fa.fa-angle-double-down'), ` ${this.localized_.scheduleExtProps} `, m('i.fa.fa-angle-double-down'))
        ]),
        m('.col-md-8', [
          this.createYearsPagination(),
          this.createCalendar()
        ])
      ]),
      this.deleteDialog_.body
    ])
  }
}
