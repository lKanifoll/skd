'use strict'
import m from 'mithril'
import validator from 'validator'
import StaffModel from '../models/staff'
import CardModel from '../models/card'
import AccessProfileModel from '../models/access-profile'
import ConfirmDialog from '../components/confirm-dialog'

export default class Employee {
  constructor() {
    this.employee_ = new StaffModel()
    this.freeCards_ = []
    this.myCards_ = []
    this.status_ = m('div')
    this.selectedCard_ = null
    this.deleteDialog_ = m('div')
    this.profiles_ = []
    this.selectedProfile_ = null
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message)
  }

  oninit() {
    // Load employee
    const uuid = m.route.param('uuid')
    if (uuid) {
      this.employee_.uuid = uuid
      StaffModel.load(uuid)
        .then(employee => {
          this.employee_ = employee
          // Load cards
          return CardModel.loadAll()
        })
        .then(() => {
          this.updateCardsView()
          return AccessProfileModel.loadAll()
        })
        .then(profiles => {
          this.profiles_ = profiles
        })
        .catch(err => {
          this.error = `Ошибка при загрузке данных: ${err.message}`
        })
    }
  }

  updateCardsView() {
    const cards = CardModel.getLoadedCards()
    this.freeCards_ = cards.filter(card => { return !validator.isUUID(card.user_uuid) })
    if (this.freeCards_.length > 0) {
      this.selectedCard_ = this.freeCards_[0]
    } else {
      this.selectedCard_ = null
    }
    this.myCards_ = cards.filter(card => { return this.employee_.hasCard(card.code) })
  }

  saveEmployee() {
    this.status_ = m('div')
    this.employee_.save().then(() => {
      this.success = `Данные сохранены`
      this.updateCardsView()
    }).catch(err => {
      this.error = `Ошибка при сохранинии данных: ${err.message}`
      this.updateCardsView()
    })
  }

  detachCard(card) {
    this.status_ = m('div', { id: 'status' })
    this.employee_.removeCard(card)
    this.employee_.save()
      .then(() => {
        card.user_uuid = ''
        this.updateCardsView()
        this.success = `Карта ${card.code}:${card.comment} отвязана`
      })
      .catch(err => {
        this.error = `Ошибка при отвязывании карты ${card.code}: ${err.message}`
      })
  }

  deleteEmployee() {
    this.status_ = m('div', { id: 'status' })
    this.employee_.delete()
      .then(() => {
        m.route.set('/staff')
      })
      .catch(err => {
        this.error = `Не удалось удалить: ${err.message}`
      })
  }

  getPersonView() {
    return m('person', [
      this.status_,
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'uuid' }, 'Индентификатор')),
        m('input', {
          type: 'text',
          class: 'form-control',
          value: this.employee_.uuid,
          disabled: true,
          'aria-label': 'uuid',
          'aria-describedby': 'uuid' })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'surname' }, 'Фамилия')),
        m('input', {
          type: 'text',
          class: 'form-control',
          value: this.employee_.surname,
          oninput: m.withAttr('value', value => { this.employee_.surname = value }),
          'aria-label': 'surname',
          'aria-describedby': 'surname' })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'name' }, 'Имя')),
        m('input', {
          type: 'text',
          class: 'form-control',
          value: this.employee_.name,
          oninput: m.withAttr('value', value => { this.employee_.name = value }),
          'aria-label': 'name',
          'aria-describedby': 'name' })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'second_name' }, 'Отчество')),
        m('input', {
          type: 'text',
          class: 'form-control',
          oninput: m.withAttr('value', value => { this.employee_.second_name = value }),
          value: this.employee_.second_name,
          'aria-label': 'second_name',
          'aria-describedby': 'second_name' })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'position' }, 'Должность')),
        m('input', {
          type: 'text',
          class: 'form-control',
          oninput: m.withAttr('value', value => { this.employee_.position = value }),
          value: this.employee_.position,
          'aria-label': 'position',
          'aria-describedby': 'position' })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'department' }, 'Подразделение')),
        m('input', {
          type: 'text',
          class: 'form-control',
          oninput: m.withAttr('value', value => { this.employee_.department = value }),
          value: this.employee_.department,
          'aria-label': 'department',
          'aria-describedby': 'department' })
      ]),
      this.createProfileSelect(),
      m('br'),
      m('button', { class: 'btn btn-outline-dark', onclick: () => { this.saveEmployee() } }, 'Сохранить'),
    ])
  }

  createProfileSelect() {
    return m('div', { class: 'input-group' }, [
      m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'access_profile' }, 'Профиль доступа')),
      m('select', {
        class: 'form-control',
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
      m('ul', { class: 'list-group' }, [
        this.myCards_.map(card => {
          return m('li', { key: `card#${card.code}`, class: 'list-group-item' },
            m(`a[href=/cards/${card.code}]`, { class: 'align-middle', oncreate: m.route.link }, card.description),
            m('button', { class: 'btn btn-outline-danger btn-sm float-right', onclick: () => { this.detachCard(card) } }, 'X')
          )
        })
      ]),
      m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, [
          m('button', {
            class: 'btn btn-outline-success',
            type: 'button',
            onclick: () => {
              if (this.selectedCard_) {
                this.employee_.addCard(this.selectedCard_)
                this.selectedCard_.user_uuid = this.employee_.uuid
                this.freeCards_ = this.freeCards_.filter(card => { return !this.employee_.hasCard(card.code) })
                this.saveEmployee()
              }
            }
          }, 'Добавить'),
        ]),
        m('select', { class: 'form-control', oninput: m.withAttr('value', value => {
          value = parseInt(value)
          this.selectedCard_ = this.freeCards_.find(card => { return card.code === value })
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
        this.error = `Ошибка при удалении сотрудника: ${err.message}`
      })
  }

  view() {
    return m('employee_edit', [
      m('div', { class: 'card-body' }, [
        m('h5', { class: 'card-title' }, 'Личные данные сотрудника'),
        this.getPersonView(),
      ]),
      // Cards
      this.createCardsView(),
      m('div', { class: 'card-body' }, [
        m('button', { class: 'btn btn-outline-danger', 'data-toggle': 'modal', 'data-target': '#deleteDialog', onclick: () => {
          this.deleteDialog_ = m(ConfirmDialog, {
            question: `Сотрудник ${this.employee_.full_name} будет удалён. Продолжить?`,
            on_confirm_cb: () => { this.confirmDelete() },
            id: 'deleteDialog'
          })
        } }, 'Удалить сотрудника'),
        this.deleteDialog_
      ])
    ])
  }
}
