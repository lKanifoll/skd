'use strict'
import m from 'mithril'
import validator from 'validator'
import StaffModel from '../../models/staff'
import CardModel from '../../models/card'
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

export default class Employee {
  constructor() {
    this.employee_ = new StaffModel()
    this.freeCards_ = []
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
          // Load cards
          return CardModel.loadPage(1)
        })
        .then(() => {
          this.updateCardsView()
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
            })}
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

  createImage(image) {
    if (!image) { document.getElementById('photo_caption').innerText = 'Сделать фото сотрудника' }
    // Configure photo picker
    m.mount(document.getElementById('photo_picker_container'), { view: () => {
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
    } })
  }

  updateCardsView() {
    const cards = CardModel.getLoadedCards()
    this.freeCards_ = cards.filter(card => !validator.isUUID(card.user_uuid))
    if (this.freeCards_.length > 0) {
      this.selectedCard_ = this.freeCards_[0]
    } else {
      this.selectedCard_ = null
    }
    this.myCards_ = cards.filter(card => this.employee_.hasCard(card.code))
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
    this.employee_.save()
      .then(() => {
        this.updateCardsView()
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
        this.status_.success = `Данные сохранены`
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при сохранинии данных: ${err.message}`
        this.updateCardsView()
      })
  }

  onDetachCard(card) {
    this.status_.clear()
    this.employee_.removeCard(card)
    this.employee_.save()
      .then(() => {
        card.user_uuid = ''
        this.updateCardsView()
        this.status_.success = `Карта ${card.code}:${card.comment} отвязана`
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
        m('select.custom-select', {
          id: prop.id,
          value: this.employee_.getProperty(prop.name),
          required: prop.required,
          oninput: m.withAttr('value', value => {
            if (value === '') {
              delete this.employee_.deleteProperty(prop.name)
            } else {
              this.employee_.setProperty(prop.name, value)
            }
            document.getElementById(prop.id).classList.remove('is-invalid')
          })
        }, [
          dir.values.map(value => {
            return m('option', {
              key: `dir_value_${value}`,
              value: value,
              selected: this.employee_.getProperty(prop.name) === value
            }, value)
          })
        ])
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
    return m('form', {
      onsubmit: event => { event.preventDefault(); this.onSaveEmployee() }
    }, [
      m('#staff_edit_status_container'),
      this.props_.map(prop => this.createPropInput(prop)),
      m('.input-group.mb-2#select_access_profile_container'),
      m('.input-group.mb-2#select_access_point_container'),

      // Authorization user
      AuthService.role === 'admin' ?
        m('.input-group.mb-4', [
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
        ])
      :
        m(''),

      // Control buttons
      m('button.btn.btn-outline-success.mr-2', { type: 'submit' }, 'Сохранить'),
      m('button.btn.btn-outline-danger', {
        type: 'button',
        'data-toggle': 'modal',
        'data-target': '#deleteDialog',
        onclick: () => {
          this.deleteDialog_ = m(ConfirmDialog, {
            question: `Сотрудник ${this.employee_.full_name} будет удалён. Продолжить?`,
            on_confirm_cb: () => { this.confirmDelete() },
            id: 'deleteDialog'
          })
        }
      }, 'Удалить сотрудника'),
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
    return m('div', { class: 'card-body' }, [
      m('h5', { class: 'card-title' }, 'Карты'),
      m('ul.mb-1', { class: 'list-group' }, [
        this.myCards_.map(card => {
          return m('li', { key: `card#${card.code}`, class: 'list-group-item' },
            m(`a[href=/cards/${card.code}]`, { class: 'align-middle', oncreate: m.route.link }, card.description),
            m('button.btn.btn-outline-danger.btn-sm.float-right', { type: 'button', onclick: () => { this.onDetachCard(card) } }, m('i.fa.fa-trash'))
          )
        })
      ]),
      m('.input-group', [
        m('.input-group-prepend', [
          m('button.btn.btn-outline-success', {
            type: 'button',
            onclick: () => {
              if (this.selectedCard_) {
                this.employee_.addCard(this.selectedCard_)
                this.selectedCard_.user_uuid = this.employee_.uuid
                this.freeCards_ = this.freeCards_.filter(card => !this.employee_.hasCard(card.code))
                this.onSaveEmployee()
              }
            }
          }, m('i.fa.fa-plus')),
        ]),
        m('select', { class: 'form-control', oninput: m.withAttr('value', value => {
          value = parseInt(value)
          this.selectedCard_ = this.freeCards_.find(card => card.code === value)
        }) }, [
          this.freeCards_.map((card, idx) => {
            return m('option', { key: card.code, selected: idx === 0, value: card.code }, card.description)
          })
        ])
      ]),
    ])
  }

  confirmDelete() {
    this.employee_.delete()
      .then(() => {
        m.route.set('/staff')
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при удалении сотрудника: ${err.message}`
      })
  }

  view() {
    return m('employee_edit', [
      m('.row', [
        m('.col-sm-3.text-center', { style: 'min-width: 330px' }, [
          m('h4#photo_caption', 'Фото сотрудника'),
          m('#photo_picker_container.mb-4'),
          // Cards
          m(StaffCardsSelect)
          // this.createCardsView(),
        ]),

        m('.col-lg-9', { style: 'max-width: 1080px' }, [
          m('h4', 'Личные данные сотрудника'),
          this.createEmployeeView(),
          this.deleteDialog_
        ])

      ])
    ])
  }
}
