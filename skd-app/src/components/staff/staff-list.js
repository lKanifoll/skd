'use strict'
import m from 'mithril'
import StaffModel from '../../models/staff'
import AccessProfileModel from '../../models/access-profile'
import StaffPropertiesModel from '../../models/staff-property'
import Status from '../status'

class StaffList {
  constructor() {
    this.staff_ = StaffModel.getLoaded()
    this.profiles_ = []
    this.search_ = { surname: '', name: '', second_name: '' }
    this.staffTable_ = m('div', { id: 'staff-table' })
    this.allChecked_ = false
    this.tableProps_ = []
    this.status_ = new Status()
  }

  set searching(searching) {
    const button = document.getElementById('search_button')
    if (searching) {
      button.setAttribute('disabled', 'disabled')
      m.render(button, m('span.spinner-grow.spinner-grow-sm', { role: 'status' }))
    } else {
      button.removeAttribute('disabled')
      m.render(button, m('i.fa.fa-search'))
    }
  }

  oncreate() {
    m.mount(document.getElementById('staff_list_status'), this.status_)

    AccessProfileModel.loadAll()
      .then(profiles => {
        this.profiles_ = profiles
        return StaffPropertiesModel.loadAll()
      })
      .then(props => {
        this.tableProps_ = props.filter(prop => prop.show_in_search && !prop.default)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  startSearch() {
    this.status_.clear()

    this.staff_ = []
    this.searching = true
    let search = {}
    search = {
      surname: this.search_.surname,
      name: this.search_.name,
      second_name: this.search_.second_name
    }

    StaffModel.search(search)
      .then(staff => {
        this.staff_ = staff
        if (staff.length === 0) {
          this.success = "Ничего не найдено"
        }
        this.searching = false
      }).catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка поиска: ${err.message}`
        this.staff_ = []
        this.searching = false
      })
  }

  deleteEmployee(employee) {
    this.status_.clear()
    employee.delete()
      .then(() => {
        this.success = `Пользователь ${employee.full_name} успешно удалён`
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка во время удаления пользователя: ${err.message}`
      })
    this.staff_ = StaffModel.getLoaded()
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

    this.status_.clear()
    Promise.all(this.staff_.map(employee => {
      if (employee.checked || this.allChecked_) {
        employee.delete()
      }
    }))
    .then(() => {
      this.success = `Все отмеченные пользователи успешно удалены`
    })
    this.staff_ = StaffModel.getLoaded()
  }

  createStaffTable() {
    return m('staff_table', [
      m('.form-inline.mb-2', [
        m('.form-group.mr-1', m('button.btn.btn-sm.btn-outline-success', { onclick: () => m.route.set('/staff/add') }, m('i.fa.fa-plus'))),
        m('.form-group', m('button.btn.btn-sm.btn-outline-danger', { onclick: () => { this.deleteSelected() } }, m('i.fa.fa-trash')))
      ]),
      m('table.table.table-hover.table-sm', [
        m('thead.thead-dark', m('tr', [
          m('th', { scope: 'col' }, m('.custom-control.custom-checkbox', m('input.custom-control-input', {
            type: 'checkbox',
            id: 'staff_all_check',
            checked: this.allChecked_,
            onclick: () => { this.allChecked_ = !this.allChecked_ }
          }), m('label.custom-control-label', { for: 'staff_all_check' }))),
          ['#', { display_name: 'ФИО' }, { display_name: 'Профиль доступа' }].concat(this.tableProps_).map((item, idx) => {
            if (idx === 0) { return m('th.text-right', { key: `thead_${idx}`, scope: 'col' }, item) }
            return m('th', { key: `thead_${idx}`, scope: 'col' }, item.display_name)
          })]
        )),
        m('tbody', this.staff_.map((employee, idx) => {
          return m('tr', {
            key: `${employee.uuid}`,
            scope: 'row',
            class: employee.checked || this.allChecked_ ? 'table-warning' : '',
            onclick: () => { employee.checked = !employee.checked }
          }, [
            m('td.align-middle', m('.custom-control.custom-checkbox', m('input.custom-control-input', {
              type: 'checkbox',
              id: employee.uuid + '_check',
              checked: employee.checked || this.allChecked_,
              onclick: () => { employee.checked = !employee.checked }
            }), m('label.custom-control-label', { for: employee.uuid + '_check' }))),
            m('td.align-middle.text-right', idx + 1),
            m('td.align-middle', m(`a[href=/staff/${employee.uuid}]`, { oncreate: m.route.link }, employee.full_name)),
            m('td.align-middle', this.getProfileName(employee.access_profile)),
            this.tableProps_.map(prop => {
              return m('td.align-middle', employee.getProperty(prop.name))
            })
          ])
        }))
      ]) // table
    ])
  }

  createSearchBtn() {
    return m('button.btn.btn-outline-success.mb-2', {
      type: 'button',
      id: 'search_button',
      onclick: () => { this.startSearch() }
    }, m('i.fa.fa-search'))
  }

  createSnsSearch() {
    return [
      m('.col-auto', [
        m('label', { for: 'surname', class: 'sr-only' }, 'Фамилия'),
        m('input.form-control.mb-2', {
          type: 'search',
          id: 'surname',
          placeholder: 'Фамилия',
          value: this.search_.surname,
          oninput: m.withAttr('value', value => { this.search_.surname = value })
        })
      ]),
      m('.col-auto', [
        m('label', { for: 'name', class: 'sr-only' }, 'Имя'),
        m('input.form-control.mb-2', {
          type: 'search',
          id: 'name',
          placeholder: 'Имя',
          value: this.search_.name,
          oninput: m.withAttr('value', value => { this.search_.name = value })
        })
      ]),
      m('.col-auto', [
        m('label', { for: 'second_name', class: 'sr-only' }, 'Отчество'),
        m('input.form-control.mb-2', {
          type: 'search',
          placeholder: 'Отчество',
          value: this.search_.second_name,
          oninput: m.withAttr('value', value => { this.search_.second_name = value })
        })
      ]),
      m('.col-auto', this.createSearchBtn())
    ]
  }

  view() {
    return m('staff_list', [
      m('#staff_list_status'),
      // Staff search form
      m('.navbar.bg-light.mb-4', [
        m('.form-row.mt-2', this.createSnsSearch())
      ]),
      // Found staff table
      this.createStaffTable()
    ])
  }
}

export default StaffList
