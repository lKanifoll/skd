'use strict'
import m from 'mithril'
import Status from '../status'
import AuthUserModel from '../../models/auth-user'
import StaffModel from '../../models/staff'
import AuthService from '../../services/auth'

export default class AdminAuthUsers {
  constructor() {
    this.users_ = []
    this.status_ = new Status()
    this.newUser_ = new AuthUserModel()
    this.toDelete_ = []
    this.addingUser_ = false
    this.delUser_ = null
  }

  oncreate() {
    m.mount(document.getElementById('admin_auth_users_status'), this.status_)

    this.newUser_.role = 'admin'

    AuthUserModel.loadAll()
      .then(users => {
        this.users_ = users
        const staff = []
        users.forEach(user => {
          if (user.user && !staff.find(uuid => user.user === uuid)) { staff.push(user) }
        })

        return Promise.all(staff.map(uuid => StaffModel.load(uuid)))
      })
      .then(staff => {
        this.users_.forEach(user => {
          const found = staff.find(employee => employee.uuid === user.user)
          if (found) { user.full_name = employee.full_name }
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  validate(user) {
    const prefix = `${user.login}`
  }

  onAddUser() {
    this.addingUser_ = true

    this.newUser_.create()
      .then(() => {
        this.addingUser_ = false
        this.users_.push(this.newUser_)
        this.newUser_.password = ''
        this.newUser_.modified = false
        this.newUser_ = new AuthUserModel()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.addingUser_ = false
        this.status_.error = `Не удалось создать нового пользователя "${this.newUser_.login}": ${err.message}`
      })
  }

  onDelUser(user) {
    this.delUser_ = user
    user.delete()
      .then(() => {
        // If current user deleted - redirect to login screen
        if (this.delUser_.login === AuthService.login) { AuthService.logout(); m.route.set('/login'); return }

        this.delUser_ = null
        this.users_ = this.users_.filter(item => item.login !== user.login)
        this.status_.success = `Пользователь "${user.login}" успешно удалён`
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.addingUser_ = false
        this.status_.error = `Не удалось удалить пользователя "${user.login}": ${err.message}`
      })
  }

  onSaveUser(user) {

  }

  createUserForm(user) {
    let button
    if (user === this.newUser_) {
      button = m('button.btn.btn-sm.btn-outline-success', {
        disabled: this.addingUser_,
        onclick: () => { this.onAddUser() }
      }, this.addingUser_ ? m('.spinner.spinner-grow.spinner-grow-sm') : m('i.fa.fa-plus'))
    } else if (user.modified) {
      button = m('button.btn.btn-sm.btn-outline-dark', {
        disabled: this.addingUser_,
        onclick: () => { this.onSaveUser(user) }
      }, m('i.fa.fa-save'))
    } else {
      button = m('button.btn.btn-sm.btn-outline-danger', {
        disabled: this.addingUser_,
        onclick: () => { this.onDelUser(user) }
      }, m('i.fa.fa-trash'))
    }

    return m('.form-inline', [
      m('.form-group.mr-3', button),

      // Login
      m('.form-group.mr-2', [
        m('input.form-control', {
          type: 'text',
          value: user.login,
          id: `${user.login}_login_input`,
          readonly: this.newUser_ !== user,
          placeholder: 'Имя пользователя',
          oninput: event => {
            user.login = event.target.value
            user.modified = true
          }
        })
      ]),

      // Password
      m('.form-group.mr-2', [
        m('input.form-control', {
          type: 'password',
          value: user.password,
          placeholder: 'Введите пароль',
          oninput: event => {
            user.password = event.target.value
            user.modified = true
          }
        })
      ]),

      // Confirm password
      m('.form-group.mr-2', [
        m('input.form-control', {
          type: 'password',
          value: user.confirm,
          placeholder: 'Подтвердите пароль',
          oninput: event => {
            user.confirm = event.target.value
            user.modified = true
          }
        })
      ]),

      // Role select
      m('.form-group.mr-2', [
        m('select.custom-select', {
          value: 'admin',
          oninput: event => {
            user.role = event.target.value
            user.modified = true
          }
        }, [
          m('option', { value: 'admin' }, 'Администратор'),
          m('option', { value: 'user' }, 'Оператор')
        ])
      ]),

      // Attached employee
      m('.form-group.mr-2', [
        m('input.form-control', {
          type: 'text',
          value: user.full_name,
          disabled: true,
          placeholder: 'Не прикреплен'
        })
      ])
    ])
  }

  view() {
    return m('.container', [
      m('#admin_auth_users_status'),
      m('ul.list-group', { style: 'display: inline-block' }, [
        this.users_.map(user => {
          return m('li.list-group-item', { key: `auth_user_${user.login}` }, this.createUserForm(user))
        }),
        m('li.list-group-item', this.createUserForm(this.newUser_))
      ])
    ])
  }
}
