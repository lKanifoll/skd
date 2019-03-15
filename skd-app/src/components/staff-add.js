'use strict'

import m from 'mithril'
import StaffModel from '../models/staff'

export default class StaffForm {
  constructor() {
    this.employee_ = new StaffModel()
  }

  clearStatus() {
    m.render(document.getElementById('staff_add_status'), null)
  }

  set error(message) {
    m.render(document.getElementById('staff_add_status'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  set success(message) {
    m.render(document.getElementById('staff_add_status'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  createPerson() {
    this.clearStatus()
    this.employee_.create()
      .then(() => {
        this.success = m(
          `a[href=/staff/${this.employee_.uuid}]`,
          { oncreate: m.route.link },
          `Сотрудник ${this.employee_.full_name} успешно добавлен`
        )
        this.employee_ = new StaffModel()
      })
      .catch(err => {
        this.error = `Ошибка при добавлении нового сотрудника: ${err.message}`
      })
  }

  view() {
    return m('staff_add',[
      m('#staff_add_status'),
      m('h3.text-center', 'Добавить нового сотрудника'),
      m('.form-group', [
        m('label', { for: 'uuid' }, 'ID'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'uuid',
          disabled: true,
          value: this.employee_.uuid
        })
      ]),
      m('.form-group', [
        m('label', { for: 'person_surname' }, 'Фамилия'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_surname',
          placeholder: 'Введите фамилию сотрудника',
          oninput: m.withAttr('value', (value) => { this.employee_.surname = value }),
          value: this.employee_.surname
        })
      ]),
      m('.form-group', [
        m('label', { for: 'person_name' }, 'Имя'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_name',
          placeholder: 'Введите имя сотрудника',
          oninput: m.withAttr('value', (value) => { this.employee_.name = value }),
          value: this.employee_.name
        })
      ]),
      m('.form-group', [
        m('label', { for: 'person_second_name' }, 'Отчество'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_second_name',
          placeholder: 'Введите отчество сотрудника',
          oninput: m.withAttr('value', (value) => { this.employee_.second_name = value }),
          value: this.employee_.second_name
        })
      ]),
      m('.form-group', [
        m('label', { for: 'person_position' }, 'Должность'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_position',
          placeholder: 'Введите должность сотрудника',
          oninput: m.withAttr('value', (value) => { this.employee_.position = value }),
          value: this.employee_.position
        })
      ]),
      m('.form-group', [
        m('label', { for: 'person_department' }, 'Подразделение'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_department',
          placeholder: 'Введите подразделение сотрудника',
          oninput: m.withAttr('value', (value) => { this.employee_.department = value }),
          value: this.employee_.department
        })
      ]),
      m('button.btn.btn-outline-dark', {
        type: 'button',
        onclick: () => { this.createPerson() }
      }, 'Добавить')
    ])
  }
}
