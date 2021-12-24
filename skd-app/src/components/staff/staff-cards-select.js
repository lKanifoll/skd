import m from 'mithril'
import jquery from 'jquery'
import validator from 'validator'
import CardModel from '../../models/card'
import AccessEventModel from '../../models/access-event'
import AccessPointFactory from '../../models/access-point/access-points-factory'
import listener from '../../services/sse-listener'
import Localized from '../../models/localiztion'

const MAX_CARDS_IN_LIST = 8

export default class StaffCardsSelect {
  constructor() {
    this.localized_ = new Localized()
    this.cardsCount_ = 0
    this.cards_ = []
    this.onError_ = () => {}
    this.onCardAdd_ = () => {}
    this.cardCode_ = ''
    this.searching_ = false

    this.points_ = []
    this.point_ = null

    this.onAccess_ = data => {
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'NO CARD USER') {
        if (!this.point_ || this.point_.uuid === event.access_point_uuid) {
          this.cardCode_ = event.card_code.toString()
          document.getElementById('cards_select_input').focus()
          m.redraw()
        }
      }
    }
  }

  oncreate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onCardAdd_ = vnode.attrs.on_card_add_cb || this.onCardAdd_

    const dd = jquery('#cards_select_dropdown')
    dd.on('shown.bs.dropdown', () => m.redraw())
    dd.on('hidden.bs.dropdown', () => m.redraw())

    this.loadCards()
      .then(() => AccessPointFactory.loadAll())
      .then(points => {
        this.points_ = points.filter(point => point.identification_method !== 'card_and_pin' && point.side_a_identification_method !== 'card_and_pin' && point.side_b_identification_method !== 'card_and_pin')
        m.redraw()
      })
      .catch(err => this.onError_(err))
  }

  onremove() {
    listener.unsubscribe('access', this.onAccess_)
  }

  onupdate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onCardAdd_ = vnode.attrs.on_card_add_cb || this.onCardAdd_
  }

  async loadCards() {
    if (this.searching_) { return }

    this.searching_ = true
    try {
      const count = await CardModel.count()
      const pages = Math.ceil(count / CardModel.PAGE_SIZE)
      if (!pages) { return }
      if (pages < 2) { this.cards_ = await CardModel.loadPage(1) } else {
        this.cards_ = await CardModel.loadPage(pages - 1)
        Array.prototype.push.apply(this.cards_, await CardModel.loadPage(pages))
      }
      const cards = this.cards_.filter(card => !card.user_uuid)
      this.cardsCount_ = cards.length
      this.cards_ = cards
      this.cards_ = cards.slice(Math.max(cards.length - MAX_CARDS_IN_LIST, 0)) // get last MAX_CARDS_IN_LIST cards
    } catch (err) {
      this.onError_(err)
    }
    this.searching_ = false
    m.redraw()
  }

  async onAddCard() {
    if (!validator.isNumeric(this.cardCode_, { no_symbols: true })) { return }
    try {
      const card = await CardModel.load(this.cardCode_)
      this.cards_ = this.cards_.filter(item => item.code !== card.code)
      this.onCardAdd_(card)
      this.cardCode_ = ''
      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff' }); return }
      if (err.status === 404) { this.onError_(this.localized_.staffCardErrorNotExist.replace('#####', this.cardCode_)); return }
      this.onError_(`${this.localized_.staffCardStatusErrorAdd} ${this.cardCode_}: ${err.message}`)
    }
  }

  async onCardsSearch(query) {
    if (this.searching_) { return }

    this.searching_ = true
    try {
      const res = await CardModel.search(query)
      this.cards_ = res.cards.slice(0, MAX_CARDS_IN_LIST)
      this.cardsCount_ = res.cards.length
      // Show dropdown with found cards
      document.getElementById('cards_select_dropdown').classList.add('show')
      document.getElementById('cards_select_dropdown_menu').classList.add('show')
      document.getElementById('cards_select_input').setAttribute('aria-expanded', true)
      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff' }); return }
      this.onError_(`${this.localized_.staffCardStatusErrorSearch}: ${err.message}`)
    }
    this.searching_ = false
  }

  onToggleListen() {
    if (this.listen_) {
      listener.unsubscribe('access', this.onAccess_)
    } else {
      listener.subscribe('access', this.onAccess_)
    }
    this.listen_ = !this.listen_
  }

  view() {
    return m('', [
      // Access ponint listener controls
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('.form-row', [
          m('.col-auto', this.listen_
            ? m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off'))
            : m('button.btn.btn-outline-success.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off')),),
          m('.col', [
            m('select.custom-select', {
              value: this.point_ ? this.point_.uuid : '',
              oninput: m.withAttr('value', value => {
                if (!value) { this.point_ = null; return }
                this.point_ = this.points_.find(point => point.uuid === value)
              })
            }, [
              m('option', { value: '', selected: this.point_ === null }, this.localized_.staffCardReadyControlerDefault),
              this.points_.map(point => m('option', {
                value: point.uuid,
                selected: this.point_ && this.point_.uuid === point.uuid,
                key: point.uuid
              }, point.name))
            ])
          ])
        ])
      ]),

      // Cards search input
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.flex-grow-1', { onsubmit: event => { event.preventDefault(); this.onAddCard() } }, [
          m('.input-group', [
            m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus'))),
            m('.dropup#cards_select_dropdown.flex-grow-1', [
              m('input.form-control#cards_select_input', {
                type: 'text',
                'data-toggle': 'dropdown',
                'aria-expanded': 'false',
                value: this.cardCode_,
                autocomplete: 'off',
                required: true,
                oninput: event => {
                  this.cardCode_ = event.target.value
                  if (!this.cardCode_) { this.loadCards() }
                  if (!this.cardsCount_ && !validator.isNumeric(this.cardCode_, { no_symbols: true })) {
                    event.target.classList.add('is-invalid')
                  } else {
                    event.target.classList.remove('is-invalid')
                    if (this.cardCode_.length >= 2) {
                      this.onCardsSearch(this.cardCode_)
                    }
                  }
                }
              }),
              m('.dropdown-menu.shadow#cards_select_dropdown_menu', { type: 'button' }, [
                this.cards_.map(card => m('a.dropdown-item[href=#]', {
                  class: card.user_uuid ? 'disabled' : '',
                  onclick: event => {
                    event.preventDefault()
                    this.cardCode_ = card.code
                    document.getElementById('cards_select_input').focus()
                  }
                }, card.description)),
                this.cardsCount_ > MAX_CARDS_IN_LIST
                  ? m('a.dropdown-item.disabled[href=#].text-center', {
                    onclick: event => { event.preventDefault() }
                  }, '...')
                  : null,
                this.searching_
                  ? m('a.dropdown-item.[href=#].text-center', {
                    onclick: event => event.preventDefault()
                  }, m('.spinner-border.spinner-border-sm.text-danger'))
                  : null
              ])
            ]) // dropdown
          ]), // input-group
        ]) // form
      ])
    ])
  }
}
