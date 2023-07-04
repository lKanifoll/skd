import m from 'mithril'
import jquery from 'jquery'
import validator from 'validator'
import { DateTime } from 'luxon'
import IdentifierModel from '../../models/identifier'
import AccessEventModel from '../../models/access-event'
import AccessPoints from '../../models/access-point-v2/access-point'
import listener from '../../services/sse-listener'
import StaffCardsSettingsForm from './staff-cards-settings-form'

const MAX_CARDS_IN_LIST = 10

export default class StaffCardsSelect {
  constructor() {
    this.cardsCount_ = 0
    this.cards_ = []

    this.onError_ = () => {}
    this.onCardAdd_ = () => {}
    this.onNewCardSetColor = () => {}

    this.cardCode_ = ''
    this.searching_ = false

    this.points_ = []
    this.point_ = null

    this.onAccess_ = data => {
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'NO CARD USER' || event.reason === 'UNKNOWN CARD') {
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
    this.onNewCardSetColor = vnode.attrs.on_new_card_set_color_cb || this.onNewCardSetColor

    const dd = jquery('#cards_select_dropdown')
    dd.on('shown.bs.dropdown', () => m.redraw())
    dd.on('hidden.bs.dropdown', () => m.redraw())

    this.loadCards()
      .then(() => AccessPoints.loadAll())
      .then(points => {
        this.points_ = points.filter(point => point.identification_method !== 'card_and_pin' && point.side_a_identification_method !== 'card_and_pin' && point.side_b_identification_method !== 'card_and_pin')
        m.redraw()
      })
      .catch(err => this.onError_(err))
    if (document.getElementById('cards_select_input')) {
      document.getElementById('cards_select_input').addEventListener('focusout', () => {
        setTimeout(this.hideDropDownMenu, 250)
      })
    }
  }

  onremove() {
    listener.unsubscribe('access', this.onAccess_)
  }

  onupdate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onCardAdd_ = vnode.attrs.on_card_add_cb || this.onCardAdd_
    this.onNewCardSetColor = vnode.attrs.on_new_card_set_color_cb || this.onNewCardSetColor
  }

  async loadCards() {
    if (this.searching_) { return }
    this.searching_ = true
    try {
      const count = await IdentifierModel.count()
      if (!count) this.searching_ = false
      const pages = Math.ceil(count / IdentifierModel.PAGE_SIZE)
      if (!pages) { return }
      if (pages < 2) { this.cards_ = await IdentifierModel.loadPage(1) } else {
        this.cards_ = await IdentifierModel.loadPage(pages - 1)
        Array.prototype.push.apply(this.cards_, await IdentifierModel.loadPage(pages))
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

  openCardFormSettings() {
    const el = document.querySelector('.staff-cards-settings-form')
    if (el) el.style.display = 'flex'
  }

  async isCardExists(cardCode) {
    // Функция работает на проверку true/false
    return IdentifierModel.load(cardCode).then(data => data).catch(() => '')
  }

  getSessionStorage() {
    return sessionStorage.getItem('skd_card_settings') ? JSON.parse(sessionStorage.getItem('skd_card_settings')) : null
  }

  setCardSettings(storage, uuid = '') {
    function getMillisFromDate(yyyyLLdd) {
      // yyyyLLdd формат - '2027-07-12' превращает в 166886468646
      return +new Date(yyyyLLdd)
    }

    return {
      code: this.cardCode_,
      privilege: +storage.privilege,
      disposable: storage.disposable === 'true',
      format: 'card',
      active_from: getMillisFromDate(storage.active_from),
      active_to: getMillisFromDate(storage.active_to),
      comment: storage.comment,
      user_uuid: uuid,
      ext_privileges: storage.ext_privileges
    }
  }

  async createNewCard(cardSettings) {
    let card = {
      code: this.cardCode_,
      privilege: 1,
      disposable: false,
      format: 'card',
      active_from: DateTime.local().startOf('day').toFormat('yyyy-LL-dd'),
      active_to: DateTime.local().plus({ year: 5 }).toFormat('yyyy-LL-dd'),
      comment: '',
      user_uuid: '',
      ext_privileges: []
    }

    if (cardSettings) card = this.setCardSettings(cardSettings)
    else if (this.getSessionStorage()) card = this.setCardSettings(this.getSessionStorage())
    else {
      // Не позволяем создать новую карту без установки настроек и принудительно открываем форму настроек
      this.openCardFormSettings()
      return
    }

    try {
      const cardModel = new IdentifierModel(card)
      await cardModel.create()
    } catch (err) { this.onError_(`Ошибка при добавлении карты ${this.cardCode_}: ${err.message}`) }
  }

  async loadNewAddedCard(newCardCode = '') {
    if (!(await this.isCardExists(this.cardCode_))) return

    try {
      const card = await IdentifierModel.load(this.cardCode_)
      this.cards_ = this.cards_.filter(item => item.code !== card.code)
      this.onCardAdd_(card)
      this.onNewCardSetColor(newCardCode)
      this.cardCode_ = ''
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff' }); return }
      if (err.status === 404) { this.onError_(`Карты с кодом ${this.cardCode_} не существует`); return }
      this.onError_(`Ошибка при добавлении карты ${this.cardCode_}: ${err.message}`)
    }
  }

  showCardSettingsButton(code = '') {
    const element = document.querySelector('.staff-cards-select_show-settings-btn')
    // /\D/.test(code) - проверка на наличие только цифр в коде карты
    if (code && !/\D/.test(code)) element.style.display = 'flex'
    else element.style.display = 'none'
  }

  async onAddCard(cardSettings = '') {
    let newCardCode = ''
    if (!validator.isNumeric(this.cardCode_, { no_symbols: true })) { return }

    const cardExists = await this.isCardExists(this.cardCode_)
    if (!cardExists) {
      await this.createNewCard(cardSettings)
      newCardCode = this.cardCode_
    }

    if (!(await this.isCardExists(this.cardCode_))) return

    await this.loadNewAddedCard(newCardCode)
    m.redraw()

    this.showCardSettingsButton(this.cardCode_)
  }

  async onCardsSearch(query) {
    if (this.searching_) { return }

    this.searching_ = true
    try {
      const res = await IdentifierModel.search(query)
      this.cards_ = res.identifiers.slice(0, MAX_CARDS_IN_LIST)
      this.cardsCount_ = res.identifiers.length
      // Show dropdown with found cards
      if (this.cardsCount_) this.showDropDownMenu()
      else this.hideDropDownMenu()

      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff' }); return }
      this.onError_(`Ошибка при поиске карт: ${err.message}`)
    }
    this.searching_ = false
  }

  showDropDownMenu() {
    document.getElementById('cards_select_dropdown').classList.add('show')
    document.getElementById('cards_select_dropdown_menu').classList.add('show')
    document.getElementById('cards_select_input').setAttribute('aria-expanded', true)
  }

  hideDropDownMenu() {
    document.getElementById('cards_select_dropdown').classList.remove('show')
    document.getElementById('cards_select_dropdown_menu').classList.remove('show')
    document.getElementById('cards_select_input').setAttribute('aria-expanded', false)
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
          m('.col-auto', { style: 'display: flex;' },
            // this.listen_
            //   ? m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off'))
            //   : m('button.btn.btn-outline-success.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off')),
            m('.custom-control.custom-switch', { style: 'align-self: center;' }, [
              m('input', {
                type: 'checkbox',
                class: 'custom-control-input',
                id: 'read_card_toggle',
                checked: this.listening_,
                onclick: () => {
                  this.onToggleListen()
                }
              }),
              m('label.custom-control-label', { for: 'read_card_toggle' }, ''),
            ])),
          m('.col', [
            m('select.custom-select', {
              value: this.point_ ? this.point_.uuid : '',
              oninput: m.withAttr('value', value => {
                if (!value) { this.point_ = null; return }
                this.point_ = this.points_.find(point => point.uuid === value)
              })
            }, [
              m('option', { value: '', selected: this.point_ === null }, 'Ожидать все точки прохода'),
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
        m('form.flex-grow-1', { onsubmit: event => { event.preventDefault(); this.cardCode_ = String(+this.cardCode_); this.onAddCard() } }, [
          m('.input-group', [
            m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus'))),
            m('.dropup#cards_select_dropdown.flex-grow-1', [
              m('input.form-control#cards_select_input', {
                type: 'text',
                // 'data-toggle': 'dropdown',
                // 'aria-expanded': 'false',
                value: this.cardCode_,
                autocomplete: 'off',
                required: true,
                oninput: async event => {
                  this.cardCode_ = event.target.value.replace(/^0+/, '')
                  const isCardExists = await this.isCardExists(this.cardCode_)
                  if (!this.cardCode_ || isCardExists) {
                    this.showCardSettingsButton()
                  } else {
                    this.showCardSettingsButton(this.cardCode_)
                  }
                  if (!this.cardCode_) { this.loadCards() }
                  if (!this.cardsCount_ && !validator.isNumeric(this.cardCode_, { no_symbols: true })) {
                    event.target.classList.add('is-invalid')
                  } else {
                    event.target.classList.remove('is-invalid')
                    if (this.cardCode_.length >= 1) {
                      this.onCardsSearch(this.cardCode_)
                    } else this.hideDropDownMenu()
                  }
                },
                onclick: async (event) => {
                  if (event.target.value) {
                    this.onCardsSearch(this.cardCode_)
                  } else {
                    await this.loadCards()
                    if (this.cards_.length > 0) {
                      this.showDropDownMenu()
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
                    document.getElementById('cards_select_input').classList.remove('is-invalid')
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
              ]),
              m('div', {
                class: 'staff-cards-select_show-settings-btn',
                onclick: () => {
                  document.querySelector('.staff-cards-settings-form').style.display = 'flex'
                }
              }, [m('i.fa.fa-cog.staff-cards-select_show-settings-icon')]),
              m(StaffCardsSettingsForm, {
                on_add_new_card: cardSettings => {
                  this.cardCode_ = String(+this.cardCode_)
                  this.onAddCard(cardSettings)
                }
              })
            ]) // dropdown
          ]), // input-group
        ]) // form
      ])
    ])
  }
}
