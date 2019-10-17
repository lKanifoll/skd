'use strict'
import m from 'mithril'
import CardModel from '../../models/card'
import AccessEventModel from '../../models/access-event'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import sse from '../../services/sse-listener'
import Auth from '../../services/auth'
import { DateTime } from 'luxon'

class CardAdd {
  constructor() {
    this.status_ = new Status()
    this.newCards_ = []
    this.manualCard_ = new CardModel()
    this.points_ = []
    this.point_ = null
    this.listening_ = false
    this.defaultPrivilege_ = 1
    this.defaultDisposable_ = false
    this.defaultExpire_ = DateTime.local().plus({ years: 5 })
    this.defaultComment_ = `Добавлена ${Auth.login} ${DateTime.local().toFormat('dd.MM.yyyy')}`

    this.onAccess_ = data => {
      if (!this.listening_) { return }
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'UNKNOWN CARD') {
        if (this.point_ === null || event.access_point_uuid === this.point_.uuid) {
          this.onNewCard(event.card_code)
        }
      }
    }
  }

  oncreate() {
    m.mount(document.getElementById('card_add_status_container'), this.status_)
    sse.subscribe('access', this.onAccess_)

    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login/', { redirect: '/cards/add' }) }
        this.status_.error = `Не удалось загрузить точки прохода: ${err.message}`
      })
  }

  onremove() {
    sse.unsubscribe('access', this.onAccess_)
  }

  onNewCard(code) {
    if (this.newCards_.find(card => card.code === code)) { return }

    this.newCards_.push(new CardModel({
      code,
      privilege: this.defaultPrivilege_,
      comment: this.defaultComment_
    }))
    m.redraw()
  }

  validate(card, id) {
    let ok = true
    if (!card.code) {
      document.getElementById('card_code_' + id).classList.add('is-invalid')
      ok = false
    }

    if (!card.privilege_) {
      document.getElementById('card_privilege_' + id).classList.add('is-invalid')
      ok = false
    }

    return ok
  }

  onRemoveCard(card) {
    this.newCards_ = this.newCards_.filter(item => item.code !== card.code)
  }

  onAddManualCard() {
    if (!this.validate(this.manualCard_, 'manual_card')) {
      return
    }

    if (this.newCards_.find(card => card.code === this.manualCard_.code) !== undefined) { return }

    this.newCards_.push(this.manualCard_)
    this.manualCard_ = new CardModel()
  }

  createCardForm(card) {
    const manual = card === this.manualCard_
    const id = manual ? 'manual_card' : card.code.toString()
    const tag = manual ? 'form' : ''

    return m(tag + '.form-row#add_card_form_' + id, {
      onsubmit: event => { event.preventDefault(); this.onAddManualCard() }
    }, [
      m('.col-auto', [
        manual ?
        m('button.btn.btn-outline-success.mr-1.my-1', { type: 'submit' }, m('i.fa.fa-plus')) :
        m('button.btn.btn-outline-danger.mr-1.my-1', { type: 'button', onclick: () => this.onRemoveCard(card) }, m('i.fa.fa-times')),
      ]),

      // Card code
      m('.col-md-3', [
        m('input.form-control.mr-1.my-1#card_code_' + id, {
          type: 'text',
          placeholder: 'Код карты',
          value: card.code,
          oninput: event => {
            card.code = event.target.value
            if (manual && this.newCards_.find(item => item.code == event.target.value)) {
              event.target.classList.add('is-invalid')
            } else {
              event.target.classList.remove('is-invalid')
            }
          }
        }),
        m('.invalid-feedback', `Введите уникальное число`),
      ]),

      // Card privilege
      m('.col-md-1', [
        m('input.form-control.mr-1.my-1#card_privilege_' + id, {
          type: 'text',
          placeholder: 'Уровень привилегий',
          value: card.privilege,
          oninput: event => {
            card.privilege = event.target.value
            event.target.classList.remove('is-invalid')
          }
        }),
        m('.invalid-feedback', `Введите число`),
      ]),

      m('.col-auto', [
        m('select.custom-select.mr-1.my-1#card_disposable_' + id, {
          value: card.disposable_,
          oninput: m.withAttr('value', value => card.disposable_ = value === 'true')
        }, [
          m('option', { value: 'false', selected: card.disposable_ }, 'Многоразовая'),
          m('option', { value: 'true', selected: card.disposable_ }, 'Одноразовая')
        ])
      ]),

      m('.col-md-2.mr-1.my-1', [
        m('input.form-control', {
          type: 'text'
        })
      ]),

      // Card comment
      m('.flex-grow-1', [
        m('input.form-control.mr-1.my-1#card_comment_' + id, {
          type: 'text',
          placeholder: 'Описание',
          value: card.comment,
          oninput: m.withAttr('value', value => {
            card.comment = value
          })
        })
      ])
    ]) // form
  }

  onCardsCreate() {
    if (!this.newCards_.length) { return }

    // Validate
    let valid = true
    this.newCards_.forEach(card => {
      if (!this.validate(card, card.code)) { valid = false }
    })

    if (!valid) { return }

    this.newCards_.forEach(card => {
      card.create()
        .then(() => {
          this.newCards_ = this.newCards_.filter(item => item.code !== card.code)
          if (!this.newCards_.length) { this.status_.success = `Все карты успешно добавлены` }
          m.redraw()
        })
        .catch(err => {
          if (err.status === 401) { return m.route.set('/login', { redirect: '/cards/add' }) }
          this.status_.error = `Не удалось добавить карту ${card.code}: ${err.message}`
          m.redraw()
        })
    })
  }

  view() {
    return m('#card_add_component', [
      m('#card_add_status_container'),

      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-3', [
        m('form.form-inline.my-1.flex-grow-1', {
          onsubmit: event => { event.preventDefault(); this.listening_ = !this.listening_ }
        }, [
          this.listening_ ?
            m('button.btn.btn-outline-danger.mr-2.my-1', { type: 'submit' }, m('i.fa.fa-power-off')) :
            m('button.btn.btn-outline-success.mr-2.my-1', { type: 'submit' }, m('i.fa.fa-power-off')),

          m('select.custom-select.mr-4.my-1', {
            value: this.point_ ? this.point_.uuid : '',
            oninput: m.withAttr('value', value => {
              if (!value) { this.point_ = null }
              else { this.point_ = this.points_.find(point => point.uuid === value) }
            })
          }, [
            m('option', { value: '', selected: this.point_ === null }, 'Все точки прохода'),
            this.points_.map(point => {
              return m('option', { value: point.uuid, selectd: this.point_ && this.point_.uuid === point.uuid }, point.name)
            })
          ]),

          // Default values
          m('label.mr-2.my-1', 'Значения по умолчанию:'),

          m('input.form-control.mr-2.my-1#default_privilege', {
            type: 'text',
            value: this.defaultPrivilege_,
            placeholder: 'Уровень привилегий',
            oninput: event => {
              this.defaultPrivilege_ = event.target.value
              const value = parseInt(this.defaultPrivilege_, 10)
              if (Number.isNaN(value)) {
                event.target.classList.add('is-invalid')
              } else {
                this.defaultPrivilege_ = value
                event.target.classList.remove('is-invalid')
              }
            }
          }),

          m('input.form-control.flex-grow-1#default_comment', {
            type: 'text',
            value: this.defaultComment_,
            placeholder: 'Описание',
            oninput: event => { this.defaultComment_ = event.target.value }
          })
        ]) // form
      ]),

      m('ul.list-group.list-group-flush.mb-3', [
        this.newCards_.map(card => {
          return m('li.list-group-item', { key: card.code }, this.createCardForm(card))
        }),
        // Manual add
        m('li.list-group-item', this.createCardForm(this.manualCard_))
      ]),

      m('button.btn.btn-outline-success', { type: 'button', onclick: () => { this.onCardsCreate() } }, 'Добавить')
    ])
  }
}

export default CardAdd
