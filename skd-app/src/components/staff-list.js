'use strict'
import m from 'mithril'
import StaffModel from '../models/staff'
import AccessProfileModel from '../models/access-profile'

const thead = ['#', 'Имя', 'Должность', 'Подразделение', 'Профиль доступа', '']

class StaffList {
  constructor() {
    this.staff_ = StaffModel.getLoaded()
    this.profiles_ = []
    this.search_ = { surname: '', name: '', second_name: '', department: '' }
    this.staffTable_ = m('div', { id: 'staff-table' })
    this.searchBy_ = 'sns'
    this.allChecked_ = false
  }

  clearStatus() {
    m.mount(document.getElementById(`status_container`), null)
  }

  set error(message) {
    m.mount(document.getElementById(`status_container`), {
      view: () => { return m('div', { class: 'alert alert-danger', role: 'alert' }, message) }
    })
  }

  set success(message) {
    m.mount(document.getElementById(`status_container`), {
      view: () => { return m('div', { class: 'alert alert-success', role: 'alert' }, message) }
    })
  }

  set searching(searching) {
    if (searching) {
      const button = document.getElementById('search_button')
      button.setAttribute('disabled', 'disabled')
      m.mount(button, {
        view: () => m('span', { class: 'spinner-grow spinner-grow-sm', role: 'status' })
      })
    } else {
      const button = document.getElementById('search_button')
      button.removeAttribute('disabled')
      m.mount(button, {
        view: () => m('span', 'Найти')
      })
    }
  }

  oncreate() {
    if (this.staff_.length) { this.createStaffTable() }
    AccessProfileModel.loadAll()
      .then(profiles => {
        this.profiles_ = profiles
        if (this.staff_.length) { this.createStaffTable() }
      })
      .catch(err => {
        this.error = `Ошибка при загрузке профилей доступа: ${err.message}`
      })
  }

  search() {
    this.clearStatus()
    this.staff_ = []
    this.createStaffTable()
    this.searching = true
    let search = {}
    if (this.searchBy_ === 'sns') {
      search = {
        surname: this.search_.surname,
        name: this.search_.name,
        second_name: this.search_.second_name
      }
    } else {
      search = { department: this.search_.department }
    }

    StaffModel.search(search)
      .then(staff => {
        this.staff_ = staff
        if (staff.length === 0) {
          this.success = "Ничего не найдено"
        }
        this.createStaffTable()
        this.searching = false
      }).catch(err => {
        this.error = `Ошибка поиска: ${err.message}`
        this.staff_ = []
        this.createStaffTable()
        this.searching = false
      })
  }

  deleteEmployee(employee) {
    this.clearStatus()
    employee.delete()
      .then(() => {
        this.success = `Пользователь ${employee.full_name} успешно удалён`
      })
      .catch(err => {
        this.error = `Ошибка во время удаления пользователя: ${err.message}`
      })
    this.staff_ = StaffModel.getLoaded()
    this.createStaffTable()
  }

  getProfileName(profileUuid) {
    if (!profileUuid) { return m('span', 'не назначен') }
    const found = this.profiles_.find(profile => { return profile.uuid === profileUuid })
    if (found) { return m('span.text-success', found.name) } else { return m('span.text-danger', 'не существует') }
  }

  deleteSelected() {
    if (this.allChecked_) {
      StaffModel.clearLoaded()
    }

    this.clearStatus()
    Promise.all(this.staff_.map(employee => {
      if (employee.checked || this.allChecked_) {
        employee.delete()
      }
    }))
    .then(() => {
      this.success = `Все отмеченные пользователи успешно удалены`
    })
    this.staff_ = StaffModel.getLoaded()
    this.createStaffTable()
  }

  createStaffTable() {
    this.staffTable_ = m('staff_table', [
      m('div', { class: 'form-inline'}, [
        m('div', { class: 'form-group mb-2' }, m('button', { class: 'btn btn-sm btn-outline-danger', onclick: () => { this.deleteSelected() } }, 'Удалить'))
      ]),
      m('table', { class: 'table table-hover table-sm' }, [
        m('thead', { class: 'thead-dark' }, m('tr', [
          m('th', { scope: 'col' }, m('div', { class: 'form-check form-check-inline' }, m('input', {
            type: 'checkbox',
            class: 'form-check-input',
            checked: this.allChecked_,
            onclick: () => { this.allChecked_ = !this.allChecked_; this.createStaffTable() }
          }))),
          thead.map((item, idx) => {
            return m('th', { key: `thead#${idx}`, scope: 'col' }, item)
          })]
        )),
        m('tbody', this.staff_.map((employee, idx) => {
          return m('tr', { key: `${employee.uuid}` , scope: 'row' }, [
            m('td', { class: 'align-middle' }, m('div', { class: 'form-check form-check-inline' }, m('input', {
              type: 'checkbox',
              class: 'form-check-input',
              checked: employee.checked || this.allChecked_,
              onclick: () => { employee.checked = !employee.checked }
            }))),
            m('td', { class: 'align-middle' }, idx + 1),
            m('td', { class: 'align-middle' }, m(`a[href=/staff/${employee.uuid}]`, { oncreate: m.route.link }, employee.full_name)),
            m('td', { class: 'align-middle' }, employee.position),
            m('td', { class: 'align-middle' }, employee.department),
            m('td', { class: 'align-middle' }, this.getProfileName(employee.access_profile)),
          ])
        }))
      ])
    ])
  }

  createSearchBtn() {
    return m('button', {
      type: 'button',
      id: 'search_button',
      class: 'btn btn-outline-success',
      onclick: () => { this.search() }
    }, 'Найти')
  }

  createDepartmentSearch() {
    return [
      m('div', { class: 'col-auto' }, [
        m('label', { for: 'department', class: 'sr-only' }, 'Департамент'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'department',
          placeholder: 'Подразделение',
          value: this.search_.department,
          oninput: m.withAttr('value', value => { this.search_.department = value })
        }),
      ]),
      this.createSearchBtn()
    ]
  }

  createSnsSearch() {
    return [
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
      this.createSearchBtn()
    ]
  }

  view() {
    let search
    if (this.searchBy_ === 'sns') {
      search = this.createSnsSearch()
    } else {
      search = this.createDepartmentSearch()
    }
    return m('staff_list', [
      m('div', { id: 'status_container' }),
      // Staff search form
      m('div',
        m('div', { class: 'form-row align-items-center' }, [
          m('div', { class: 'col-auto' },
            m('select', {
              class: 'custom-select',
              oninput: m.withAttr('value', (value) => { this.searchBy_ = value })
            }, [
              m('option', { value: 'sns' }, 'По ФИО'),
              m('option', { value: 'department' }, 'По подразделению')
            ]),
          ),
          search
        ])
      ),
      m('br'),
      // Found staff table
      this.staffTable_,
    ])
  }
}

export default StaffList
