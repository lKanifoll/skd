'use strict'

import m from 'mithril'
import StaffModel from '../models/staff'

export default class StaffForm {
  constructor() {
    this.person_ = new StaffModel()
  }

  view() {
    return m('form',[
      m('p', { class: 'h3 text-center' }, 'Добавить нового сотрудника'),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'uuid' }, 'ID'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'uuid',
          disabled: true,
          value: this.person_.uuid
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'person_surname' }, 'Фамилия'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_surname',
          placeholder: 'Введите фамилию сотрудника',
          oninput: m.withAttr('value', (value) => { this.person_.surname = value }),
          value: this.person_.surname_
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'person_name' }, 'Имя'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_name',
          placeholder: 'Введите имя сотрудника',
          oninput: m.withAttr('value', (value) => { this.person_.name = value }),
          value: this.person_.name
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'person_second_name' }, 'Отчество'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_second_name',
          placeholder: 'Введите отчество сотрудника',
          oninput: m.withAttr('value', (value) => { this.person_.second_name = value }),
          value: this.person_.second_name
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'person_position' }, 'Должность'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_position',
          placeholder: 'Введите должность сотрудника',
          oninput: m.withAttr('value', (value) => { this.person_.position = value }),
          value: this.person_.position
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'person_department' }, 'Подразделение'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'person_department',
          placeholder: 'Введите подразделение сотрудника',
          oninput: m.withAttr('value', (value) => { this.person_.department = value }),
          value: this.person_.department
        })
      ]),
      m('button', {
        class: 'btn btn-outline-dark',
        onclick: () => { this.person_.create().then(() => { this.person_ = new StaffModel() }) }
      }, 'Добавить')
    ])
  }
}
