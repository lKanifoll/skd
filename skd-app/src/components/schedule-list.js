'use strict'
import m from 'mithril'
import ScheduleModel from '../models/schedule'

export default class ScheduleList {
  constructor() {
    this.schedules_ = []
  }

  clearStatus() {
    m.render(document.getElementById('status_container'), null)
  }

  set error(message) {
    m.render(document.getElementById('status_container'), m('div', { class: 'alert alert-danger', role: 'alert' }, message))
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
      m('div#status_container'),
      m('h3.text-center', 'Расписания'),
      m('br'),
      m('.list-group', [
        this.schedules_.map(schedule => {
          const years = schedule.years
          let description = `${schedule.name} (${years[0]}, ${years[1]}, ${years[2]})`
          return m('button.list-group-item list-group-item-action', {
            type: 'button',
            class: years[2] === (new Date().getYear()) ? 'text-danger' : '',
            onclick: () => { m.route.set(`/schedules/${schedule.uuid}`) }
          }, description)
        })
      ])
    ])
  }
}
