'use strict'
import m from 'mithril'
import CardModel from '../models/card'

class CardForm {
  constructor() {
    this.card_ = new CardModel()
  }

  clearStatus() {
    m.render(document.getElementById('card_add_status_container'), null)
  }

  set success(message) {
    m.render(document.getElementById('card_add_status_container'), m('.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('card_add_status_container'), m('.alert alert-danger', { role: 'alert' }, message))
  }

  createCard() {
    this.clearStatus()
    this.card_.create()
      .then(() => {
        this.success = m(`a[href=/cards/${this.card_.code}]`, { oncreate: m.route.link }, `Карта ${this.card_.code} успешно добавлена`)
        this.card_ = new CardModel()
      })
      .catch(err => {
        this.error = `Не удалось добавить карту: ${err.message}`
      })
  }

  view() {
    return m('div', [
      m('#card_add_status_container'),
      m('p', { class: 'h3 text-center' }, 'Добавить карту'),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'card_code' }, 'Код карты'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'card_code',
          placeholder: 'Введите код карты',
          value: this.card_.code,
          oninput: m.withAttr('value', (value) => { this.card_.code = value })
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'card_privilege' }, 'Уровень привилегий'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'card_privilege',
          placeholder: 'Введите уровень привилегий',
          value: this.card_.privilege,
          oninput: m.withAttr('value', (value) => { this.card_.privilege = value })
        })
      ]),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'card_comment' }, 'Описание'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'card_comment',
          placeholder: 'Введите описание',
          value: this.card_.comment,
          oninput: m.withAttr('value', (value) => { this.card_.comment = value })
        })
      ]),
      m('button', { class: 'btn btn-outline-dark', onclick: () => { this.createCard() } }, 'Добавить')
    ])
  }
}

export default CardForm
