'use strict'
import m from 'mithril'
import CardModel from '../models/card'
import StaffModel from '../models/staff'
import ConfirmDialog from '../components/confirm-dialog'

export default class CardEdit {
  constructor() {
    this.card_ = new CardModel()
    this.card_.user_name = ''
    this.status_ = m('div')
    this.fields_ = [
      { prop: 'code', name: 'Код', disabled: true, setValue: () => {} },
      { prop: 'privilege', name: 'Уровень привилегий', disabled: false, setValue: value => { this.card_.privilege = parseInt(value) } },
      { prop: 'comment', name: 'Описание', disabled: false, setValue: value => { this.card_.comment = value } }
    ]
    this.deleteDialog_ = m('div')
  }

  set error(message) {
    this.status_ = m('div', { class: 'alert alert-danger', role: 'alert' }, message)
  }

  set success(message) {
    this.status_ = m('div', { class: 'alert alert-success', role: 'alert' }, message)
  }

  oncreate() {
    this.status_ = m('div')
    const code = m.route.param('code')
    CardModel.load(code)
      .then(card => {
        this.card_ = card
        return StaffModel.load(card.user_uuid)
      })
      .then(employee => {
        this.card_.user_name = m(`a[href=/staff/${employee.uuid}]`, { oncreate: m.route.link }, employee.full_name)
      })
      .catch(err => {
        this.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  saveCard() {
    this.status_ = m('div')
    this.card_.save()
      .then(() => {
        this.success = 'Данные карты успешно сохранены'
      })
      .catch(err => {
        this.error = `Ошибка при сохранении данных: ${err.message}`
      })
  }

  deleteCard() {
    this.status_ = m('div')
    this.card_.delete()
      .then(() => {
        m.route.set('/cards')
      })
      .catch(err => {
        this.error = `Ошибка удаления карты: ${err.message}`
      })
  }

  view() {
    // Input fields
    const components = this.fields_.map(field => {
      return m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: field.name }, field.name)),
        m('input', {
          type: 'text',
          class: 'form-control',
          placeholder: field.name,
          'aria-label': field.name,
          'aria-describedby': field.name,
          disabled: field.disabled,
          value: this.card_[field.prop],
          oninput: m.withAttr('value', field.setValue)
        })
      ])
    })

    // User reference
    if (this.card_.user_uuid) {
      components.push(m('div', { class: 'input-group' }, [
        m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: 'Пользователь' }, 'Пользователь')),
        m(`a[href=/staff/${this.card_.user_uuid}]`, {
          class: 'form-control',
          'aria-label': 'Пользователь',
          'aria-describedby': 'Пользователь',
          oncreate: m.route.link
        }, this.card_.user_name)
      ]))
    }

    return m('card_edit', [
      this.status_,
      m('div', { class: 'card-body' },
        m('h5', { class: 'card-title' }, 'Данные карты'),
        components,
        m('br'),
        m('button', { class: 'btn btn-outline-dark', onclick: () => { this.saveCard() } }, 'Сохранить'),
        m('button', { class: 'btn btn-outline-danger float-right', 'data-toggle': 'modal', 'data-target': '#deleteCard', onclick: () => {
          this.deleteDialog_ = m(ConfirmDialog, {
            id: 'deleteCard',
            question: `Вы действительно хотите удалить карту #${this.card_.code}?`,
            on_confirm_cb: () => { this.deleteCard() }
          })
        } }, 'Удалить' ),
        this.deleteDialog_
      )
    ])
  }
}
