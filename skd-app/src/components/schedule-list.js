'use strict'
import m from 'mithril'
import ScheduleModel from '../models/schedule'

export default class ScheduleList {
  constructor() {
    this.schedules_ = []
  }

  clearStatus() {
    m.mount(document.getElementById('status_container'), null)
  }

  set error(message) {
    m.mount(document.getElementById('status_container'), {
      view: () => { return m('div', { class: 'alert alert-danger', role: 'alert' }, message) }
    })
  }

  oncreate() {
    this.clearStatus()
    ScheduleModel.loadAll()
      .then(schedules => {
        this.schedules_ = schedules
      })
      .catch(err => {
        this.error = err.message
      })
  }

  view() {
    return m('schedule_list', [
      m('div', { id: 'status_container' }),
      m('h3', { class: 'text-center' }, 'Расписания')
    ])
  }
}
