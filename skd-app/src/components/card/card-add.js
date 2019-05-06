'use strict'
import m from 'mithril'
import CardModel from '../../models/card'
import Status from '../status'

class CardForm {
  constructor() {
    this.card_ = new CardModel()
    this.status_ = new Status()

    this.onEnter_ = event => {
      if (event.keyCode === 13) {
        document.getElementById('add_card_btn').click()
      }
    }
  }

  oncreate() {
    m.mount(document.getElementById('card_add_status_container'), this.status_)

    document.body.addEventListener('keydown', this.onEnter_)
  }

  onremove() {
    document.body.removeEventListener('keydown', this.onEnter_)
  }

  validate() {
    let ok = true
    if (!this.card_.code) {
      document.getElementById('card_code').classList.add('is-invalid')
      ok = false
    }

    if (!this.card_.privilege_) {
      document.getElementById('card_privilege').classList.add('is-invalid')
      ok = false
    }

    return ok
  }

  createCard() {
    if (!this.validate()) { return }

    this.status_.clear()
    this.card_.create()
      .then(() => {
        this.status_.success = m(`a[href=/cards/${this.card_.code}]`, { oncreate: m.route.link }, `Карта ${this.card_.code} успешно добавлена`)
        this.card_ = new CardModel()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось добавить карту: ${err.message}`
      })
  }

  view() {
    return m('#card_add_component', [
      m('#card_add_status_container'),
      m('.card.shadow', { style: 'width: 500px' }, [
        m('.card-header.bg-dark.text-white', m('h5.text-center', 'Добавить карту')),
        m('.card-body', [
          m('form#add_card_form', { onsubmit: event => { event.preventDefault(); this.createCard() } }, [
            // Card code
            m('.form-group', [
              m('label', { for: 'card_code' }, 'Код карты'),
              m('input.form-control#card_code', {
                type: 'text',
                placeholder: 'Введите код карты',
                value: this.card_.code,
                oninput: event => {
                  this.card_.code = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', `Введите число`)
            ]),

            // Card privilege
            m('.form-group', [
              m('label', { for: 'card_privilege' }, 'Уровень привилегий'),
              m('input.form-control#card_privilege', {
                type: 'text',
                placeholder: 'Введите уровень привилегий',
                value: this.card_.privilege,
                oninput: event => {
                  this.card_.privilege = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', `Введите число`)
            ]),

            // Card comment
            m('.form-group', [
              m('label', { for: 'card_comment' }, 'Описание'),
              m('input.form-control#card_comment', {
                type: 'text',
                placeholder: 'Введите описание',
                value: this.card_.comment,
                oninput: m.withAttr('value', value => {
                  this.card_.comment = value
                })
              })
            ]),

            m('button.btn.btn-outline-dark.btn-block.btn-lg#add_card_btn', { type: 'submit' }, 'Добавить')
          ]) // form

        ]) // card-body
      ]) // card
    ])
  }
}

export default CardForm
