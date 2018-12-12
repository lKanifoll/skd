'use strict'
import m from 'mithril'
import CardModel from '../models/card'

class CardForm {
  constructor() {
    this.card_ = new CardModel()
  }

  view() {
    return m('form', [
      m('p', { class: 'h3 text-center' }, 'Добавить карту'),
      m('div', { class: 'form-group' }, [
        m('label', { for: 'card_code' }, 'Код карты'),
        m('input', {
          type: 'text',
          class: 'form-control',
          id: 'card_code',
          placeholder: 'Введите код карты',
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
          oninput: m.withAttr('value', (value) => { this.card_.comment = value })
        })
      ]),
      m('button', { class: 'btn btn-outline-dark', onclick: () => { this.card_.create() } }, 'Добавить')
    ])
  }
}

export default CardForm
