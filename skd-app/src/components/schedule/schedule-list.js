import m from 'mithril'
import ScheduleModel from '../../models/schedule'
import Status from '../status'
import Localized from '../../models/localiztion'

export default class ScheduleList {
  constructor() {
    this.localized_ = new Localized()
    this.schedules_ = []
    this.status_ = new Status()
  }

  oncreate() {
    m.mount(document.getElementById('schedule_list_status'), this.status_)

    ScheduleModel.loadAll()
      .then(schedules => {
        this.schedules_ = schedules
        if (!schedules.length) {
          this.status_.success = this.localized_.scheduleNotExist
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = err.message
      })
  }

  view() {
    return m('schedule_list', [
      m('#schedule_list_status.mb-2'),
      m('.list-group.list-group-flush', [
        this.schedules_.map(schedule => {
          const years = schedule.years
          const description = `${schedule.name} (${years[0]}, ${years[1]}, ${years[2]})`
          return m('button.list-group-item.list-group-item-action', {
            type: 'button',
            class: years[2] === (new Date().getYear()) ? 'text-danger' : '',
            onclick: () => { m.route.set(`/admin/schedules/${schedule.uuid}`) }
          }, description)
        })
      ]),
      m('button.btn.btn-outline-success.btn-block.text-center.mt-2', {
        type: 'button',
        onclick: () => { m.route.set('/admin/schedule_create') }
      }, m('i.fa.fa-plus'))
    ])
  }
}
