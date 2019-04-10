'use strict'
import m from 'mithril'
import ScheduleModel from '../../models/schedule'
import { DateTime } from 'luxon'
import genUuid from 'uuid/v1'

const templates = ['5/2', '2/2', '1/3', '']

function validateTime(value, id) {
  const e = document.getElementById(id)
  if (DateTime.fromFormat(value, 'H:mm').isValid) {
    e.classList.remove('border', 'border-danger')
  } else {
    e.classList.add('border', 'border-danger')
  }
}

function validateDate(value, id) {
  const e = document.getElementById(id)
  const dt = DateTime.fromFormat(value, 'd.L.yyyy')
  if (dt.isValid) {
    e.classList.remove('border', 'border-danger')
  } else {
    e.classList.add('border', 'border-danger')
  }

  return dt
}

export default class ScheduleCreate {
  constructor(vnode) {
    this.editForm_ = vnode.attrs.edit_form
    this.schedule_ = new ScheduleModel()
    this.init()
    this.template_ = templates[0]

    this.selectFromTo_ = ''
    this.manualSelect_ = true
  }

  init() {
    this.selectedYear_ = this.schedule_.years[0]
    this.calendar_ = this.schedule_.getCalendar(this.selectedYear_)
    this.start_ = DateTime.local(this.selectedYear_)
    this.stop_ = DateTime.local(this.selectedYear_ + 1).minus({ days: 1})
  }

  oncreate() {
    if (this.editForm_) {
      ScheduleModel.loadById(m.route.param('uuid'))
        .then(schedule => {
          this.schedule_ = schedule
          this.init()
        })
        .catch(err => {
          this.error = err.message
        })
    }
  }

  clearStatus() {
    m.render(document.getElementById('schedule_status_container'), null)
  }

  set success(message) {
    m.render(document.getElementById('schedule_status_container'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('schedule_status_container'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  createWeekRow(date, month) {
    const days = [1, 2, 3, 4, 5, 6, 7]
    return m('tr', [
      days.map(_weekday => {
        let cls = ''
        if (month !== date.month) {
          cls = 'text-muted width text-center'
        } else {
          if (this.calendar_[`${date.day}.${date.month}`] === '0') { cls = 'text-danger width text-center font-weight-bold' }
          else { cls = 'text-center font-weight-bold' }

          if ((date.equals(this.start_) || date.equals(this.stop_)) && !this.manualSelect_) {
            cls += ' bg-info'
          }
        }


        const savedDay = date.day
        const savedMonth = date.month
        const ret = m('td', {
          id: genUuid(),
          scope: 'col',
          class: cls,
          style: this.manualSelect_ || this.selectFromTo_ !== '' ? { cursor: 'pointer' } : {},
          'date-day': `${date.day}.${date.month}`,
          onmouseenter: m.withAttr('id', id => {
            document.getElementById(id).classList.add('bg-light')
          }),
          onmouseleave: m.withAttr('id', id => {
            document.getElementById(id).classList.remove('bg-light')
          }),
          onclick: month !== date.month ? () => {} : m.withAttr('date-day', (day) => {
            if (this.manualSelect_) {
              const calendar = this.schedule_.getCalendar(this.selectedYear_)
              if (calendar[day] === '0') {
                calendar[day] = '1'
              } else {
                calendar[day] = '0'
              }
            } else if (this.selectFromTo_ === 'from') {
              this.start_ = DateTime.local(this.selectedYear_, savedMonth, savedDay )
              this.selectFromTo_ === ''
            } else if (this.selectFromTo_ === 'to') {
              this.stop_ = DateTime.local(this.selectedYear_, savedMonth, savedDay )
              this.selectFromTo_ === ''
            }
          })
        }, date.day)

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
    return m('table.table.table-sm.table-borderless.w-25', [
      m('thead', m('tr', m('th', { colspan: '7' }, monthString))),
      m('tbody', [
        weeks
      ])
    ])
  }

  createCalendar() {
    const months = []
    for (let i = 1; i <= 12; ++i) {
      months.push(this.createMonth(i))
    }

    return m('.container', m('.row', [
      months.map((month, idx) => m('.col-sm', { key: `month_${idx}`}, month))
    ]))
  }

  createToolbox() {
    return m('template_toolbox', [
      m('.cusom-control.custom-switch.mr-2.mb-2', [
        m('input.custom-control-input', {
          type: 'checkbox',
          id: 'manual_select',
          checked: this.manualSelect_,
          oninput: m.withAttr('checked', checked => { this.manualSelect_ = checked })
        }),
        m('label.custom-control-label', { for: 'manual_select' }, 'Установить вручную')
      ]),
      m('select.custom-select.mr-2.mb-2', {
        value: this.template_,
        disabled: this.manualSelect_,
        oninput: m.withAttr('value', value => { this.template_ = value })
      }, [
        templates.map(template => m('option', {
          key: `template_${template}`,
          value: template,
          disabled: this.manualSelect_,
          selected: template === this.template_,
        }, template ? `шаблон ${template}` : `сброс`))
      ]),
      m('.input-group.mr-2.mb-2', [
        m('.input-group-prepend', m('span.input-group-text', 'С')),
        m('input#schedule_start_input.form-control', {
          type: 'text',
          disabled: this.manualSelect_,
          onclick: () => {
            this.selectFromTo_ = 'from'
          },
          oncreate: () => {
            document.getElementById('schedule_start_input').setAttribute('value', this.start_.toFormat('d.L.yyyy'))
          },
          oninput: m.withAttr('value', value => {
            this.selectFromTo_ = ''
            const dt = validateDate(value, 'schedule_start_input')
            if (dt.isValid) {
              this.start_ = dt.set({ year: this.selectedYear_ })
            }
          })
        })
      ]),
      m('.input-group.mr-2.mb-2', [
        m('.input-group-prepend', m('span.input-group-text', 'По')),
        m('input#schedule_stop_input.form-control', {
          type: 'text',
          disabled: this.manualSelect_,
          onclick: () => {
            this.selectFromTo_ = 'to'
          },
          oncreate: () => {
            document.getElementById('schedule_stop_input').setAttribute('value', this.stop_.toFormat('d.L.yyyy'))
          },
          oninput: m.withAttr('value', value => {
            this.selectFromTo_ = ''
            const dt = validateDate(value, 'schedule_stop_input')
            if (dt.isValid) {
              this.stop_ = dt.set({ year: this.selectedYear_ })
            }
          })
        })
      ]),
      m('button.btn.btn-outline-dark', {
        type: 'button',
        disabled: this.manualSelect_,
        onclick: () => { this.applyTemplate() }
      }, 'Применить'),
    ])
  }

  applyTemplate() {
    let date = new DateTime(this.start_)
    let count = 0
    let work = true

    switch (this.template_) {
      case '':
        while(date <= this.stop_) {
          this.calendar_[`${date.day}.${date.month}`] = '1'
          date = date.plus({ days: 1 })
        }
        break;
      case '5/2':
        while(date <= this.stop_) {
          if (date.weekday === 6 || date.weekday === 7) {
            this.calendar_[`${date.day}.${date.month}`] = '0'
          } else {
            this.calendar_[`${date.day}.${date.month}`] = '1'
          }
          date = date.plus({ days: 1 })
        }
        break;
      case '2/2':
        while(date <= this.stop_) {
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
        break;
      case '1/3':
        while(date <= this.stop_) {
          if (work) {
            this.calendar_[`${date.day}.${date.month}`] = '1'
          } else {
            this.calendar_[`${date.day}.${date.month}`] = '0'
          }

          ++count
          if (work === true) {
            count = 0
            work = false
          } else {
            if (count === 3) {
              work = true
            }
          }
          date = date.plus({ days: 1 })
        }
        break;
    }
  }

  createSchedule() {
    this.clearStatus()
    this.schedule_.create()
      .then(() => {
        this.success = `Расписание "${this.schedule_.name}" успешно сохранено`
        this.schedule_ = new ScheduleModel()
      })
      .catch(err => {
        this.error = `Не удалось сохранить расписание: ${err.message}`
      })
  }

  saveSchedule() {
    this.clearStatus()
    this.schedule_.save()
      .then(() => {
        this.success = `Расписание "${this.schedule_.name}" успешно сохранено`
      })
      .catch(err => {
        this.error = `Не удалось сохранить расписание: ${err.message}`
      })
  }

  deleteSchedule() {
    this.clearStatus()
    this.schedule_.delete()
      .then(() => {
        m.route.set('/schedules')
      })
      .catch(err => {
        this.error = err.message
      })
  }

  createSubmitControls() {
    let buttons
    if (this.editForm_) {
      buttons = [
        m('button.btn.btn-outline-success.mr-2', {
          type: 'button',
          onclick: () => { this.saveSchedule() }
        }, 'Сохранить'),
        m('button.btn.btn-outline-danger', {
          type: 'button',
          onclick: () => { this.deleteSchedule() }
        }, 'Удалить')
      ]
    } else {
      buttons = m('button.btn.btn-outline-success', {
        type: 'button',
        onclick: () => { this.createSchedule() }
      }, 'Создать расписание')
    }

    return m('div', [
      m('.input-group.mb-2', [
        m('.input-group-prepend', m('span.input-group-text', 'Имя')),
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
    return m('.d-flex.justify-content-center', [
      m('nav.mr-3', [
        m('ul.pagination.pagination', [
          this.schedule_.years.map(year => {
            if (year === this.selectedYear_) {
              return m('li.page-item.active', { key: `year_${year}`, type: 'button' }, m('a.page-link', year))
            } else {
              return m('li.page-item', { type: 'button', key: `year_${year}` }, m('a.page-link', {
                onclick: () => {
                  this.selectedYear_ = year
                  this.calendar_ = this.schedule_.getCalendar(year)
                  this.start_ = DateTime.local(this.selectedYear_)
                  this.stop_ = DateTime.local(this.selectedYear_ + 1).minus({ days: 1 })
                } }, year))
            }
          }) // map
        ])
      ]), // nav
    ])
  }

  createIntervals() {
    return m('intervals_control', [
      this.schedule_.intervals.map((interval, idx) => {
        return m('.input-group.mb-2', { key: `interval_${idx}` }, [
          m('.input-group-prepend', m('span.input-group-text', 'c')),
          m('input#schedule_from_input.form-control', {
            type: 'text',
            value: interval.from,
            oninput: m.withAttr('value', value => {
              interval.from = value
              validateTime(value, 'schedule_from_input')
            })
          }),
          m('.input-group-prepend', m('span.input-group-text', 'до')),
          m('input#schedule_to_input.form-control.mr-1', {
            type: 'text',
            value: interval.to,
            oninput: m.withAttr('value', value => {
              interval.to = value
              validateTime(value, 'schedule_to_input')
            })
          }),
          this.schedule_.intervals.length > 1 ?
            m('button.btn.btn-outline-danger.btn', {
              type: 'button',
              onclick: () => { this.schedule_.removeInterval(idx) }
            }, '-') : null
        ])
      }),
      m('button.btn.btn-outline-success.btn-lg.btn-block', {
        type: 'button',
        onclick: () => { this.schedule_.intervals.push({ from: '9:00', to: '17:00' }) }
      }, '+')
    ])
  }

  view() {
    return m('schedule_create', [
      m('#schedule_status_container'),
      m('.row', [
        m('.col-md-5', [
          m('.card.mb-4', [
            m('.card-header', 'Установка рабочих/выходных дней'),
            m('.card-body', this.createToolbox())
          ]),
          m('.card.mb-4', [
            m('.card-header', 'Рабочие часы'),
            m('.card-body', this.createIntervals())
          ]),
          m('.card', m('.card-body', this.createSubmitControls())),
        ]),
        m('.col-md-7', [
          this.createYearsPagination(),
          this.createCalendar()
        ])
      ]),
    ])
  }
}
