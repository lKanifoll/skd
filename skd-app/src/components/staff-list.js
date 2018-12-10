'use strict'
import m from 'mithril'
import StaffModel from '../models/staff'

const thead = ['ID', 'Имя', 'Должность', 'Подразделение', 'Профиль доступа']

class StaffList {
  constructor() {
    this.staff_ = []
  }

  update() {
    StaffModel.loadAll().then(staff => {
      this.staff_ = staff
    })
  }

  oncreate() {
    this.update()
  }

  view() {
    return m('staff_list', [
      m('table', { class: 'table table-hover' }, [
        m('thead', { class: 'thead-dark' }, m('tr', thead.map((item, idx) => {
          return m('th', { key: `thead#${idx}`, scope: 'col' }, item)
        }))),
        m('tbody', { class: 'thead-dark' }, this.staff_.map((person, idx) => {
          return m('tr', { key: `${person.uuid}` , scope: 'row' }, [
            m('td', m(`a[href=/staff/${person.uuid}]`, { oncreate: m.route.link }, person.uuid)),
            m('td', person.full_name),
            m('td', person.position),
            m('td', person.department),
            m('td', person.access_profile)
          ])
        }))
      ]),
      m('br'),
      m('button', { class: 'btn btn-outline-dark', onclick: () => { this.update() } }, 'Обновить')
    ])
  }
}

export default StaffList
