'use strict'
import m from 'mithril'
import CardModel from '../../models/card'
import AccessEventModel from '../../models/access-event'
import Status from '../status'
import sse from '../../services/sse-listener'
import Auth from '../../services/auth'
import { DateTime } from 'luxon'

class CardAdd {
  constructor() {
    this.card_ = new CardModel()
    this.status_ = new Status()
    this.newCards_ = []
    this.manualCard_ = new CardModel()
    this.point_ = null

    this.onAccess_ = data => {
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'UNKNOWN CARD') {
        this.onNewCard(event.card_code)
      }
    }
  }

  oncreate() {
    m.mount(document.getElementById('card_add_status_container'), this.status_)
    sse.subscribe('access', this.onAccess_)
  }

  onremove() {
    sse.unsubscribe('access', this.onAccess_)
  }

  onNewCard(code) {
    if (this.newCards_.find(card => card.code === code)) { return }

    this.newCards_.push(new CardModel({
      code,
      privilege: 1,
      comment: `Добавлена ${Auth.login} ${DateTime.local().toFormat('dd.MM.yyyy')}`
    }))
    m.redraw()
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

  onCreateCard() {
    if (!this.validate()) { return }

    this.status_.clear()
    this.card_.create()
      .then(() => {
        this.status_.success = m(`a[href=/card/${this.card_.code}]`, { oncreate: m.route.link }, `Карта ${this.card_.code} успешно добавлена`)
        this.card_ = new CardModel()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось добавить карту: ${err.message}`
      })
  }

  onRemoveCard(card) {
    this.newCards_ = this.newCards_.filter(item => item.code !== card.code)
  }

  onAddManualCard() {
    this.newCards_.push(this.manualCard_)
    this.manualCard_ = new CardModel()
  }

  createCardForm(card) {
    return m('.form-inline#add_card_form_' + card.code, [
      card === this.manualCard_ ?
        m('button.btn.btn-sm.btn-outline-success.mr-2.my-1', { type: 'button', onclick: () => this.onAddManualCard() }, m('i.fa.fa-plus')) :
        m('button.btn.btn-outline-danger.btn-sm.mr-2.my-1', { type: 'button', onclick: () => this.onRemoveCard(card) }, m('i.fa.fa-times')),
      // Card code
      m('input.form-control.mr-2.my-1#card_code_' + card.code, {
        type: 'text',
        placeholder: 'Код карты',
        value: card.code,
        oninput: event => {
          card.code = event.target.value
          event.target.classList.remove('is-invalid')
        }
      }),
      m('.invalid-feedback', `Введите число`),

      // Card privilege
      m('input.form-control.mr-2.my-1#card_privilege_' + card.privilege, {
        type: 'text',
        placeholder: 'Уровень привилегий',
        value: card.privilege,
        oninput: event => {
          card.privilege = event.target.value
          event.target.classList.remove('is-invalid')
        }
      }),
      m('.invalid-feedback', `Введите число`),

      // Card comment
      m('input.form-control.mr-2.my-1.d-flex.flex-grow-1#card_comment_' + card.comment, {
        type: 'text',
        placeholder: 'Описание',
        value: card.comment,
        oninput: m.withAttr('value', value => {
          card.comment = value
        })
      })
    ]) // form
  }

  onButtonsCreate() {
    this.newCards_.forEach(card => {
      card.create()
        .then(() => {
          this.newCards_ = this.newCards_.filter(item => item.code !== card.code)
        })
        .catch(err => {
          if (err.status === 401) { return m.route.set('/login') }
          this.status_.error = `Не удалось добавить карту: ${card.code}`
        })
    })
  }

  view() {
    return m('#card_add_component', [
      m('#card_add_status_container'),

      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-3', [
        m('.form-inline', [
          m('select.custom-select', {
            value: this.point_ ? this.point_.name : '',
            oninput: m.withAttr('value', value => {
              if (!value) { this.point_ = null }
            })
          }, [
            m('option', { value: '', selected: this.point_ === null }, 'Все точки прохода')
          ])
        ])
      ]),

      m('ul.list-group.list-group-flush.mb-3', [
        this.newCards_.map(card => {
          return m('li.list-group-item', { key: card.code }, this.createCardForm(card))
        }),
        // Manual add
        m('li.list-group-item', this.createCardForm(this.manualCard_))
      ]),

      m('button.btn.btn-outline-success', { type: 'button', onclick: () => { this.onButtonsCreate() } }, 'Добавить')
    ])
  }
}

export default CardAdd
