'use strict'
import m from 'mithril'
import CardModel from '../../models/card'
import StaffModel from '../../models/staff'
import ConfirmDialog from '../confirm-dialog'
import Status from '../status'

export default class CardEdit {
  constructor() {
    this.card_ = new CardModel()
    this.card_.user_name = ''
    this.fields_ = [
      { prop: 'code', name: 'Код', disabled: true, setValue: () => {} },
      { prop: 'privilege', name: 'Уровень привилегий', disabled: false, setValue: value => { this.card_.privilege = parseInt(value) } },
      { prop: 'comment', name: 'Описание', disabled: false, setValue: value => { this.card_.comment = value } }
    ]
    this.deleteDialog_ = null

    this.status_ = new Status()
  }

  oncreate() {
    m.mount(document.getElementById('card_edit_status'), this.status_)
    document.getElementById('privilege').focus()

    const code = m.route.param('code')
    CardModel.load(code)
      .then(card => {
        this.card_ = card
        if (card.user_uuid) { return StaffModel.load(card.user_uuid) }
        else return null
      })
      .then(employee => {
        if (employee) { this.card_.user_name = m(`a[href=/employee/${employee.uuid}]`, { oncreate: m.route.link }, employee.full_name) }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onSaveCard() {
    this.status_.clear()
    this.card_.save()
      .then(() => {
        this.status_.success = 'Данные карты успешно сохранены'
      })
      .catch(err => {
        this.status_.error = `Ошибка при сохранении данных: ${err.message}`
      })
  }

  onDeleteCard() {
    this.status_.clear()
    this.card_.delete()
      .then(() => {
        m.route.set('/cards')
      })
      .catch(err => {
        this.status_.error = `Ошибка удаления карты: ${err.message}`
      })
  }

  view() {
    // Input fields
    const components = this.fields_.map(field => {
      return m('.input-group.mb-2', [
        m('.input-group-prepend', m('span.input-group-text', field.name)),
        m('input#' + field.prop, {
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
      components.push(m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text#user', 'Пользователь')),
        m(`a[href=/employee/${this.card_.user_uuid}]`, {
          class: 'form-control',
          'aria-label': 'Пользователь',
          'aria-describedby': 'Пользователь',
          oncreate: m.route.link
        }, this.card_.user_name)
      ]))
    }

    return m('card_edit', [
      m('#card_edit_status'),
      m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onSaveCard(); return false } }, [
        m('h5.card-title', 'Данные карты'),
        components,
        m('br'),
        m('button.btn.btn-outline-dark', { type: 'submit' }, 'Сохранить'),
        m('button.btn.btn-outline-danger.float-right', { type: 'button', 'data-toggle': 'modal', 'data-target': '#delBtn',
        onclick: () => {
          this.deleteDialog_ = m(ConfirmDialog, {
            id: 'delBtn',
            question: `Вы действительно хотите удалить карту #${this.card_.code}?`,
            on_confirm_cb: () => this.onDeleteCard()
          })
        } }, 'Удалить' ),
        this.deleteDialog_
      ])
    ])
  }
}
