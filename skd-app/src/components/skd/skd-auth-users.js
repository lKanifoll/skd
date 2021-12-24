import m from 'mithril'
import { Duration } from 'luxon'
import validator from 'validator'
import Status from '../status'
import AuthUserModel from '../../models/auth-user'
import StaffModel from '../../models/staff'
import ImageModel from '../../models/image'
import AuthService from '../../services/auth'
import NoPhotoImage from '../../../images/no-photo.jpg'
import DurationInput from '../date-time/duration-input'
import CustomDialog from '../common/custom-dialog'
import Localized from '../../models/localiztion'

export default class SkdAuthUsers {
  constructor() {
    this.localized_ = new Localized()
    this.users_ = []
    this.status_ = new Status()
    this.newUser_ = new AuthUserModel()
    this.toDelete_ = []
    this.addingUser_ = false
    this.savingUser_ = false
    this.delUser_ = null

    this.deleteDialog_ = {
      header: `${this.localized_.apAuthUserDialogDeleteConfirm} "#####"?`,
      body: null
    }
  }

  async loadStaff(staff) {
    const ret = []
    for (const uuid of staff) {
      try {
        ret.push(await StaffModel.load(uuid))
      } catch (err) {
        if (err.status !== 404) { throw err }
      }
    }

    return ret
  }

  oncreate() {
    m.mount(document.getElementById('admin_auth_users_status'), this.status_)

    this.newUser_.role = 'admin'

    AuthUserModel.loadAll()
      .then(users => {
        this.users_ = users
        const staff = []
        users.forEach(user => {
          if (user.user && !staff.find(uuid => user.user === uuid)) { staff.push(user.user) }
        })

        return this.loadStaff(staff)
      })
      // Load staff
      .then(staff => {
        this.users_.forEach(user => {
          const found = staff.find(employee => employee.uuid === user.user)
          if (found) {
            user.full_name = found.full_name
            m.render(document.getElementById(`${user.login}_staff_link`), m('a.card-link', { href: `/employee/${user.user}`, oncreate: m.route.link }, m('.card-link'), user.full_name))
          }
        })

        // Load images
        staff.forEach(employee => {
          ImageModel.load(employee.uuid)
            .then(image => this.mountPhoto(image))
            .catch(err => { if (err.status === 401) { m.route.set('/login') } })
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `${this.localized_.statusErrorLoadData}: ${err.message}`
      })
  }

  mountPhoto(photo) {
    const found = this.users_.find(user => user.user === photo.uuid)
    if (!found) { return }

    const canvas = document.getElementById(`${found.login}_canvas`)
    const ctx = canvas.getContext('2d')
    const image = new Image()
    image.onload = () => {
      ctx.drawImage(image, 0, 0, 320, 240)
      const img = document.getElementById(`${found.login}_photo`)
      img.setAttribute('src', canvas.toDataURL('image/jpeg', 0.7))
      img.setAttribute('alt', found.full_name)
      img.setAttribute('title', found.full_name)
    }
    image.src = photo.image_data
  }

  validate(user) {
    const prefix = user === this.newUser_ ? `new_${user.login}` : user.login

    let ok = true
    if (user === this.newUser_ && this.newUser_.login === 'admin') {
      document.getElementById(`new_${this.newUser_.login}_login_input`).classList.add('is-invalid')
      ok = false
    }
    if (!user.login || !validator.isAlphanumeric(user.login)) {
      document.getElementById(`${prefix}_login_input`).classList.add('is-invalid')
      ok = false
    }

    if (user.password && (user.password.length < 8 || !validator.isAlphanumeric(user.password))) {
      document.getElementById(`${prefix}_password_input`).classList.add('is-invalid')
      ok = false
    }

    if (user.password && user.confirm !== user.password) {
      document.getElementById(`${prefix}_password_confirm`).classList.add('is-invalid')
      ok = false
    }

    if (user.exp < 5) {
      ok = false
    }

    return ok
  }

  onAddUser() {
    if (!this.validate(this.newUser_)) { return }

    if (this.users_.find(user => user.login === this.newUser_.login)) {
      document.getElementById(`new_${this.newUser_.login}_login_input`).classList.add('is-invalid')
      return
    }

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
        this.status_.error = `${this.localized_.apAuthUserErrorCreateNew} "${this.newUser_.login}": ${err.message}`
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
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.delUser_ = null
        this.status_.error = `${this.localized_.apAuthUserErrorDelete} "${user.login}": ${err.message}`
      })
  }

  async showDeleteDialog(user) {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header.replace('#####', user.login),
        confirmCb: async () => {
          await this.onDelUser(user)
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() }
      }
    )
  }

  onSaveUser(user) {
    if (!this.validate(user)) { return }

    this.savingUser_ = true
    user.save()
      .then(() => {
        user.modified = false
        this.savingUser_ = false
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.savingUser_ = false
        this.status_.error = `${this.localized_.apAuthUserErrorDeleteData} "${user.login}": ${err.message}`
      })
  }

  createUserForm(user) {
    // Control button
    let button
    if (user === this.newUser_) {
      button = m('button.btn.btn-block.btn-outline-success', {
        disabled: this.addingUser_,
        onclick: () => { this.onAddUser() }
      }, this.addingUser_ ? m('.spinner.spinner-grow.spinner-grow-sm') : m('i.fa.fa-plus'))
    } else if (user.modified) {
      button = m('button.btn.btn-block.btn-outline-dark', {
        disabled: this.savingUser_,
        onclick: () => { this.onSaveUser(user) }
      }, this.savingUser_ ? m('.spinner.spinner-grow.spinner-grow-sm') : m('i.far.fa-save'))
    } else {
      button = m('button.btn.btn-block.btn-outline-danger', {
        disabled: AuthService.login === user.login,
        onclick: () => { this.showDeleteDialog(user) }
      }, this.delUser_ ? m('.spinner.spinner-grow.spinner-grow-sm') : m('i.fas.fa-trash-alt'))
    }

    const prefix = user === this.newUser_ ? `new_${user.login}` : user.login
    return m('.form', [
      // Login
      m('.form-group', [
        m('label', { for: `${prefix}_login_input` }, `${this.localized_.apAuthUserNameLabel} `, m('sup', m('i.fa.fa-asterisk.text-danger'))),
        m('input.form-control', {
          id: `${prefix}_login_input`,
          type: 'text',
          value: user.login,
          autocomplete: 'off',
          readonly: this.newUser_ !== user,
          placeholder: this.localized_.apAuthUserNamePlaceholder,
          oninput: event => {
            user.login = event.target.value
            user.modified = true
            event.target.classList.remove('is-invalid')
          }
        }),
        m('.invalid-feedback', this.localized_.apAuthUserNameInvalidFeedback1),
        m('.invalid-feedback', this.localized_.apAuthUserNameInvalidFeedback2)
      ]),

      // Password
      m('.form-group', [
        m('label', { for: `${prefix}_password_input` }, `${this.localized_.apAuthUserPasswordLabel} `, m('sup', m('i.fa.fa-asterisk.text-danger'))),
        m('input.form-control', {
          id: `${prefix}_password_input`,
          type: 'password',
          value: user.password,
          autocomplete: 'off',
          placeholder: this.localized_.apAuthUserPasswordPlaceholder,
          oninput: event => {
            user.password = event.target.value
            user.modified = true
            event.target.classList.remove('is-invalid')
          }
        }),
        m('.invalid-feedback', this.localized_.apAuthUserPasswordInvalidFeedback1),
        m('.invalid-feedback', this.localized_.apAuthUserPasswordInvalidFeedback2)
      ]),

      // Confirm password
      m('.form-group', [
        m('label', { for: `${prefix}_password_confirm` }, `${this.localized_.apAuthUserPasswordConfirmLabel} `, m('sup', m('i.fa.fa-asterisk.text-danger'))),
        m('input.form-control', {
          id: `${prefix}_password_confirm`,
          type: 'password',
          value: user.confirm,
          placeholder: this.localized_.apAuthUserPasswordConfirmPlaceholder,
          oninput: event => {
            user.confirm = event.target.value
            user.modified = true
            event.target.classList.remove('is-invalid')
          }
        }),
        m('.invalid-feedback', this.localized_.apAuthUserPasswordConfirmInvalidFeedback)
      ]),

      // Role select
      m('.form-group', [
        m('label', { for: `${prefix}_role_input` }, this.localized_.apAuthRoleLabel),
        m('select.custom-select', {
          id: `${prefix}_role_input`,
          value: user.role,
          oninput: event => {
            user.role = event.target.value
            user.modified = true
          }
        }, [
          m('option', { value: 'admin', selected: user.role === 'admin' }, this.localized_.apAuthRoleAdminValue),
          m('option', { value: 'manager', selected: user.role === 'manager' }, this.localized_.apAuthRoleManagerValue),
          m('option', { value: 'user', selected: user.role === 'user' }, this.localized_.apAuthRoleOperatorValue),
          m('option', { value: 'installer', selected: user.role === 'installer' }, this.localized_.apAuthRoleInstallerValue)
        ])
      ]),

      // Token life time input
      m('.form-group', [
        m('label', { for: `${prefix}_exp_input` }, this.localized_.apAuthLongSessionLabel),
        m('span', { id: `${prefix}_exp_input`, class: user.exp < 5 ? 'is-invalid' : '' },
          m(DurationInput, {
            duration: Duration.fromObject({ minutes: user.exp }),
            minDuration: Duration.fromObject({ minutes: 5 }),
            on_change: duration => {
              user.exp = Number.parseInt(duration.hours * 60 + duration.minutes, 10)
              user.modified = true
            }
          })),
        m('.invalid-feedback', this.localized_.apAuthLongSessionInvalidFeedback)
      ]),

      m('.form-group', button)
    ])
  }

  view() {
    return m('admin_auth_users', [
      m('#admin_auth_users_status'),
      m('.row', [
        this.users_.map(user => m('.col-auto', [
          m('.card.shadow.mb-2', [
            m(`canvas#${user.login}_canvas`, { style: 'display: none', width: 320, height: 240 }),
            m(`img.card-img-top#${user.login}_photo`, { src: NoPhotoImage }),
            m('.card-body', [
              m(`#${user.login}_staff_link.mb-4`, m('p.mb-4', this.localized_.apAuthUnknown)),
              this.createUserForm(user)
            ]),
          ])
        ])),

        // New user
        m('.col-auto', [
          m('.card.shadow', [
            m('img.card-img-top', { src: NoPhotoImage }),
            m('.card-body', [
              m('p.mb-4', this.localized_.apAuthNewUser),
              this.createUserForm(this.newUser_)
            ])
          ])
        ])
      ]), // row

      this.deleteDialog_.body
    ])
  }
}
