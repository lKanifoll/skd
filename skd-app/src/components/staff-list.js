'use strict'
import m from 'mithril'
import StaffModel from '../models/staff'

const thead = ['ID', 'Имя', 'Должность', 'Подразделение', 'Профиль доступа']

class StaffList {
  constructor() {
    this.staff_ = []
    this.status_ = m('div', { id: 'status' })
    this.search_ = { surname: '', name: '', second_name: '' }
    this.staffTable_ = m('div', { id: 'staff-table' })
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert', id: 'status' }, message)
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success', role: 'alert', id: 'status' }, message)
  }

  update() {
    StaffModel.loadAll().then(staff => {
      this.staff_ = staff
    }).catch(err => {
      this.error = `Ошибка при загрузке персонала: ${err.message}`
    })
  }

  oncreate() {
    // this.update()
  }

  search() {
    this.status_ = m('div', { id: status })
    StaffModel.search(this.search_)
      .then(staff => {
        this.staff_ = staff
        if (staff.length !== 0) {
          this.cerateStaffTable()
        } else {
          this.success = "Ничего не найдено"
        }
      }).catch(err => {
        this.error = `Ошибка поиска: ${err.message}`
        this.staff_ = []
      })
  }

  cerateStaffTable() {
    this.staffTable_ = m('table', { class: 'table table-hover' }, [
      m('thead', { class: 'thead-dark' }, m('tr', thead.map((item, idx) => {
        return m('th', { key: `thead#${idx}`, scope: 'col' }, item)
      }))),
      m('tbody', { class: 'thead-dark' }, this.staff_.map(person => {
        return m('tr', { key: `${person.uuid}` , scope: 'row' }, [
          m('td', m(`a[href=/staff/${person.uuid}]`, { oncreate: m.route.link }, person.uuid)),
          m('td', person.full_name),
          m('td', person.position),
          m('td', person.department),
          m('td', person.access_profile)
        ])
      }))
    ])
  }

  view() {
    return m('staff_list', [
      this.status_,
      // Staff search form
      m('form', [
        m('div', { class: 'form-row align-items-center' }, [
          m('div', { class: 'col-auto' }, [
            m('label', { for: 'surname', class: 'sr-only' }, 'Фамилия'),
            m('input', {
              type: 'text',
              class: 'form-control',
              id: 'surname',
              placeholder: 'Фамилия',
              value: this.search_.surname,
              oninput: m.withAttr('value', value => { this.search_.surname = value })
            })
          ]),
          m('div', { class: 'col-auto' }, [
            m('label', { for: 'name', class: 'sr-only' }, 'Имя'),
            m('input', {
              type: 'text',
              class: 'form-control',
              id: 'name',
              placeholder: 'Имя',
              value: this.search_.name,
              oninput: m.withAttr('value', value => { this.search_.name = value })
            })
          ]),
          m('div', { class: 'col-auto' }, [
            m('label', { for: 'second_name', class: 'sr-only' }, 'Отчество'),
            m('input', {
              type: 'text',
              class: 'form-control',
              placeholder: 'Отчество',
              value: this.search_.second_name,
              oninput: m.withAttr('value', value => { this.search_.second_name = value })
            })
          ]),
          m('button', { class: 'btn btn-outline-success', onclick: () => { this.search() } }, 'Найти')
        ]),
      ]),

      m('br'),

      // Found staff table
      this.staffTable_,
    ])
  }
}

export default StaffList
