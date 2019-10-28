'use strict'
import m from 'mithril'
import StaffModel from '../../models/staff'
import AccessProfileModel from '../../models/access-profile'
import AbstractAccessPointModel from '../../models/access-point/abstract-access-point'
import ConfirmDialog from '../confirm-dialog'
import SelectByName from '../select-by-name'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import ImageModel from '../../models/image'
import PhotoPicker from '../photo-picker'
import Status from '../status'
import AuthUserModel from '../../models/auth-user'
import AuthService from '../../services/auth'
import StaffCardsSelect from './staff-cards-select'
import CardModel from '../../models/card'
import DropdownInput from '../dropdown-input'
import validator from 'validator'

export default class Employee {
  constructor() {
    this.employee_ = new StaffModel()
    this.myCards_ = []
    this.selectedCard_ = null
    this.deleteDialog_ = m('div')
    this.profiles_ = []
    this.props_ = []
    this.photo_ = null
    this.status_ = new Status()
    this.authUsers_ = []
    this.authUser_ = null
    this.clearAuthUser_ = null
    this.pin_ = ''
  }

  oncreate() {
    m.mount(document.getElementById('staff_edit_status_container'), this.status_)

    // Load employee
    const uuid = m.route.param('uuid')
    if (uuid) {
      this.employee_.uuid = uuid
      StaffModel.load(uuid)
        .then(employee => {
          this.employee_ = employee
          this.loadCards()
          // Access profiles select
          m.mount(document.getElementById('select_access_profile_container'), {
            view: () => {
              return m(SelectByName, {
                Model: AccessProfileModel,
                on_select_cb: profile => {
                  if (profile) { this.employee_.access_profile = profile.uuid }
                  else { this.employee_.access_profile = '' }
                },
                on_error_cb: err => {
                  if (err.status === 401) { m.route.set('/login'); return }
                  this.status_.error = `Ошибка при загрузке данных: ${err.message}`
                },
                selected_uuid: this.employee_.access_profile,
                label: 'Профиль доступа'
              })
            }
        })

          // Access points select
          m.mount(document.getElementById('select_access_point_container'), {
            view: () => { return m(SelectByName, {
              Model: AbstractAccessPointModel,
              on_select_cb: point => {
                if (point) {
                  this.employee_.access_point = point.uuid
                } else {
                  this.employee_.access_point = ''
                }
              },
              on_error_cb: err => {
                if (err.status === 401) { m.route.set('/login'); return }
                this.status_.error = `Ошибка при загрузке данных: ${err.message}`
              },
              selected_uuid: this.employee_.access_point,
              label: 'Личная точка прохода'
            }) }
          })

          return DirectoryModel.loadAll()
        })
        .then(dirs => {
          this.dirs_ = dirs
          return StaffPropertyModel.loadAll()
        })
        .then(props => {
          this.props_ = props
          props.forEach(prop => {
            if (prop.type === 'directory_entry') {
              const dir = this.dirs_.find(item => item.name === prop.value_directory)
              if (dir && dir.values.length) {
                if (prop.required) {
                  if (!this.employee_.getProperty(prop.name)) {
                    this.employee_.setProperty(prop.name, dir.values[0])
                  }
                } else {
                  dir.values.unshift('')
                }
              }
            }
          })

          ImageModel.load(this.employee_.uuid)
            .then(image => {
              this.photo_ = image
              this.createImage(image)
            })
            .catch(err => {
              if (err.status === 401) { m.route.set('/login'); return }
              if (err.status !== 404) { this.status_.error = `Ошибка при загрузке фото: ${err.message}` }
              this.createImage()
            })

          return AuthService.role === 'admin' ? AuthUserModel.loadAll() : []
        })
        // Load authorization users
        .then(users => {
          this.authUsers_ = users.filter(user => (user.user === '' || user.user === this.employee_.uuid))
          this.authUsers_.find(user => {
            if (user.user === this.employee_.uuid) {
              this.authUser_ = user
              this.clearAuthUser_ = user
              return true
            }
            return false
          })
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login'); return }
          this.status_.error = `Ошибка при загрузке данных: ${err.message}`
        })
    }
  }

  onremove() {
    m.mount(document.getElementById('photo_picker_container'), null)
  }

  async loadCards() {
    try {
      this.myCards_ = []
      for (let code of this.employee_.cards) {
        this.myCards_.push(await CardModel.load(code))
      }
      m.redraw()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/employee/' + this.employee_.uuid }) }
      this.status_.error = `Не удалось загрузить данные карт пользователя: ${err.message}`
    }
  }

  createImage(image) {
    if (!image) { document.getElementById('photo_caption').innerText = 'Сделать фото сотрудника' }

    // Configure photo picker
    const picker = document.getElementById('photo_picker_container')
    m.mount(picker, null)
    m.mount(picker, {
      view: () => {
        return m(PhotoPicker, {
          photo: image,
          image_uuid: this.employee_.uuid,
          on_photo_cb: photo => {
            this.photo_ = photo
            document.getElementById('photo_caption').innerText = 'Фото сотрудника'
          },
          on_clear_cb: () => {
            this.photo_ = null
            document.getElementById('photo_caption').innerText = 'Сделать фото сотрудника'
          }
        })
      },
    })
  }

  validate() {
    let valid = true
    for (let prop of this.props_) {
      let ok = true
      const value = this.employee_.getProperty(prop.name)
      if (prop.required && !value) {
        ok = false
      }

      if (prop.type === 'directory_entry' && prop.required && value) {
        const dir = this.dirs_.find(dir => dir.name === prop.value_directory)
        if (dir && dir.values.find(item => item === value) === undefined) {
          ok = false
        }
      }

      if (prop.type === 'integer' && value) {
        const int = parseInt(value)
        if (Number.isNaN(int) || int === null) {
          ok = false
        } else {
          this.employee_.setProperty(prop.name, int)
        }
      }

      if (this.pin_ && this.pin_.length < 4) {
        valid = false
        document.getElementById('pin_code_input').classList.add('is-invalid')
      }

      if (!ok) {
        document.getElementById(prop.id).classList.add('is-invalid')
        valid = false
      }
    }

    return valid
  }

  onSaveEmployee() {
    this.status_.clear()
    if (!this.validate()) { return }

    m.render(document.getElementById('save_employee_btn'), m('.spinner-grow.spinner-grow-sm'))
    this.employee_.save()
      .then(() => {
        if (this.photo_ !== null) {
          return this.photo_.save()
            .catch(_err => this.photo_.create())
        }
      })
      // Save auth user attachment if any
      .then(() => {
        if (this.authUser_) {
          this.authUser_.user = this.employee_.uuid
          return this.authUser_.save()
        } else { return }
      })
      .then(() => {
        if (this.clearAuthUser_ && !this.authUser_ ||
            this.clearAuthUser_ && this.authUser_.login !== this.clearAuthUser_.login) {
          this.clearAuthUser_.user = ''
          return this.clearAuthUser_.save()
        } else { return }
      })
      .then(() => {
        this.clearAuthUser_ = this.authUser_
        m.render(document.getElementById('save_employee_btn'), m('i.fa.fa-save'))
        this.pin_ = ''
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/employee/' + this.employee_.uuid }) }
        this.status_.error = `Ошибка при сохранинии данных: ${err.message}`
        m.render(document.getElementById('save_employee_btn'), m('i.fa.fa-save'))
      })
  }

  onDetachCard(card) {
    this.status_.clear()
    this.employee_.removeCard(card)
    this.employee_.save()
      .then(() => {
        card.user_uuid = ''
        // this.status_.success = `Карта ${card.code} (${card.comment}) отвязана`
        this.myCards_ = this.myCards_.filter(item => item.code !== card.code)
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при отвязывании карты ${card.code}: ${err.message}`
      })
  }

  deleteEmployee() {
    this.status_.clear()
    this.employee_.delete()
      .then(() => {
        m.route.set('/staff')
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось удалить: ${err.message}`
      })
  }

  createPropInput(prop) {
    if (prop.type === 'directory_entry') {
      let dir = this.dirs_.find(item => item.name === prop.value_directory)
      if (!dir) { dir = { values: [] } }
      return m('.input-group.mb-2', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m(DropdownInput, {
          values: dir.values,
          required: prop.required,
          current_value: this.employee_.getProperty(prop.name),
          on_input_cb: value => this.employee_.setProperty(prop.name, value)
        })
      ])
    } else {
      return m('.input-group.mb-2', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m(`input.form-control#${prop.id}`, {
          type: 'text',
          required: prop.required,
          value: this.employee_.getProperty(prop.name),
          placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязатльно для заполнения',
          oninput: m.withAttr('value', value => {
            document.getElementById(prop.id).classList.remove('is-invalid')
            if (value === '') {
              delete this.employee_.deleteProperty(prop.name)
            } else {
              this.employee_.setProperty(prop.name, value)
            }
          })
        }),
        prop.type === 'integer' ?
          m('.invalid-feedback', `Введите число`)
          : m('.invalid-feedback', `Необходимо заполнить поле "${prop.display_name}"`)
      ])
    }
  }

  createEmployeeView() {
    return m('form.card.shadow', {
      style: 'max-width: 720px',
      onsubmit: event => { event.preventDefault(); this.onSaveEmployee() }
    }, [
      m('.card-header.d-flex.align-items-center', [
        m('h4.flex-grow-1', 'Личные данные сотрудника'),
        // Control buttons
        m('.float-right', [
          m('button.btn.btn-outline-dark.mr-2#save_employee_btn', { type: 'submit' }, m('i.fa.fa-save')),
          m('button.btn.btn-outline-danger#delete_employee_btn', {
            type: 'button',
            'data-toggle': 'modal',
            'data-target': '#deleteDialog',
            onclick: () => {
              this.deleteDialog_ = m(ConfirmDialog, {
                question: `Сотрудник ${this.employee_.full_name} будет удалён. Продолжить?`,
                on_confirm_cb: () => this.onDeleteEmployee(),
                id: 'deleteDialog'
              })
            }
          }, m('i.fa.fa-trash')),
        ]) // buttons
      ]),
      m('.card-body', [
        this.props_.map(prop => this.createPropInput(prop)),
        m('.input-group.mt-4.mb-2#select_access_profile_container'),
        m('.input-group.mb-2#select_access_point_container'),

        // Authorization user
        AuthService.role === 'admin' ?
          [
            // Auth user
            m('.input-group.mb-2', [
              m('.input-group-prepend', m('.input-group-text', 'Пользователь для входа в систему')),
              m('select.custom-select', {
                value: this.authUser_ ? this.authUser_.login : '',
                oninput: m.withAttr('value', value => {
                  const found = this.authUsers_.find(user => user.login === value)
                  if (found) { this.authUser_ = found } else { this.authUser_ = null }
                })
              }, [
                m('option', { value: '', selected: !!this.authUser_ }),
                this.authUsers_.map(user => {
                  return m('option', {
                    value: user.login,
                    selected: this.authUser_ && this.authUser_.login === user.login
                  }, user.login)
                })
              ])
            ]),

            // Pin code
            m('.input-group', [
              m('.input-group-prepend', m('.input-group-text', 'Пин код')),
              m('input.form-control', {
                type: 'password',
                value: this.pin_,
                id: 'pin_code_input',
                oninput: event => {
                  const value = event.target.value
                  if (value.length > 8) { return }
                  event.target.classList.remove('is-invalid')
                  if (validator.isNumeric(value)) { this.pin_ = value; this.employee_.pin = value }
                  else { this.pin_ = ''; this.employee_.pin = '' }
                }
              }),
              m('.invalid-feedback', `Пин код должен содержать от 4 до 8 цифр`)
            ])
          ]
        : null,
      ]) // card-body
    ])
  }

  createProfileSelect() {
    return m('.input-group.mb-2', [
      m('.input-group-prepend', m('span.input-group-text', 'Профиль доступа')),
      m('select.form-control', {
        oninput: m.withAttr('value', value => {
          this.employee_.access_profile = value
        }),
        value: this.employee_.access_profile,
        'aria-label': 'access_profile',
        'aria-describedby': 'access_profile'
      },[
        m('option', { selected: this.employee_.access_profile === '', value: '' } ),
        this.profiles_.map(profile => {
          return m('option', {
            key: profile.uuid,
            value: profile.uuid,
            selected: this.employee_.access_profile === profile.uuid,
          }, profile.name)
        })
      ])
    ])
  }

  createCardsView() {
    return m('ul.mb-1.list-group.list-group-flush', [
      this.myCards_.map(card => {
        return m('li', { key: `card#${card.code}`, class: 'list-group-item' },
          m(`a[href=/card/${card.code}].mr-2`, { class: 'align-middle', oncreate: m.route.link }, card.description),
          m('button.btn.btn-outline-danger.btn-sm.float-right', { type: 'button', onclick: () => { this.onDetachCard(card) } }, m('i.fa.fa-trash'))
        )
      })
    ])
  }

  onDeleteEmployee() {
    this.status_.clear()

    m.render(document.getElementById('delete_employee_btn'), m('.spinner-grow.spinner-grow-sm'))
    this.employee_.delete()
      .then(() => {
        m.route.set('/staff')
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при удалении сотрудника: ${err.message}`
        const e = document.getElementById('delete_employee_btn')
        if (e) { m.render(e, m('i.fa.fa-trasg')) }
      })
  }

  onAttachCard(card) {
    this.employee_.addCard(card)
    this.onSaveEmployee()
    this.myCards_.push(card)
    m.redraw()
    this.loadCards()
  }

  view() {
    return m('employee_edit', [
      m('#staff_edit_status_container'),
      m('.row', [
        m('.col-auto.text-center', { style: 'min-width: 330px' }, [
          // Photo
          m('.card.shadow.mb-4', [
            m('.card-header', m('h4#photo_caption', 'Фото сотрудника')),
            m('.card-body', [
              m('#photo_picker_container'),
            ]) // card-body
          ]), // card

          // Cards
          m('.card.shadow.mb-4', [
            m('.card-header', m('h4', 'Управление картами')),
            m(StaffCardsSelect, {
              on_error_cb: message => this.status_.error = message,
              on_card_add_cb: card => this.onAttachCard(card)
            }),
            this.createCardsView(),
          ]) // card
        ]), // col

        m('.col-lg', [
          this.createEmployeeView(),
          this.deleteDialog_
        ])

      ]) // row
    ])
  }
}
