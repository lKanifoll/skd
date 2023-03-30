import m from 'mithril'
import jquery from 'jquery'
import validator from 'validator'
import { DateTime } from 'luxon'
import IdentifierModel from '../../models/identifier'
import AccessEventModel from '../../models/access-event'
import AccessPointFactory from '../../models/access-point/access-points-factory'
import listener from '../../services/sse-listener'
import QrBarCode from '../qr-bar-code'
import Status from '../status'
import VisitorsIdentifierSettingsForm from './visitor-identifier-settings-form'
import DownloadCanvasButton from '../download-canvas-button'

const MAX_CARDS_IN_LIST = 10

export default class VisitorsIdentifierSelect {
  constructor() {
    this.cardsCount_ = 0
    this.cards_ = []

    this.onError_ = () => {}
    this.onCodeAdd_ = () => {}
    this.onChangeFormat = () => {}
    this.onDetachCode = () => {}
    this.status_ = new Status()

    this.cardCode_ = ''
    this.searching_ = false

    this.points_ = []
    this.point_ = null
    this.format = 'qr'
    this.myIdentifier = null
    this.generatingCode_ = false
    this.identifierSettings_ = {
      code: '',
      format: this.format,
      privilege: 1,
      disposable: false,
      active_from: DateTime.local().startOf('day').toMillis(),
      active_to: DateTime.local().plus({ years: 5 }).endOf('day').toMillis(),
      comment: '',
      user_uuid: '',
      ext_privileges: []
    }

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
    this.onCodeAdd_ = vnode.attrs.on_code_add_cb || this.onCodeAdd_
    this.onChangeFormat = vnode.attrs.on_change_format || this.onChangeFormat
    this.format = vnode.attrs.format || this.format
    this.myIdentifier = vnode.attrs.code || this.myIdentifier
    this.onDetachCode = vnode.attrs.on_detach_code

    m.mount(document.getElementById('identifier_select_status_container'), this.status_)

    const dd = jquery('#cards_select_dropdown')
    dd.on('shown.bs.dropdown', () => m.redraw())
    dd.on('hidden.bs.dropdown', () => m.redraw())

    this.loadIdentifiers()
      .then(() => AccessPointFactory.loadAll())
      .then(points => {
        this.points_ = points.filter(point => point.identification_method !== 'card_and_pin' && point.side_a_identification_method !== 'card_and_pin' && point.side_b_identification_method !== 'card_and_pin')
        m.redraw()
      })
      .catch(err => this.onError_(err))
    document.getElementById('cards_select_input').addEventListener('focusout', () => {
      setTimeout(this.hideDropDownMenu, 250)
    })
  }

  onremove() {
    listener.unsubscribe('access', this.onAccess_)
  }

  onupdate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onCodeAdd_ = vnode.attrs.on_card_add_cb || this.onCodeAdd_
    this.onChangeFormat = vnode.attrs.on_change_format || this.onChangeFormat
    this.format = vnode.attrs.format || this.format
    this.onDetachCode = vnode.attrs.on_detach_code
    this.myIdentifier = vnode.attrs.code
  }

  async generateCode() {
    this.onDetachCode()
    const code = (await IdentifierModel.generateCode(this.format)).toString()
    m.mount(document.getElementById('code_container'),
      { view: () => m(QrBarCode, { format: this.format, code }) })
    this.generatingCode_ = true

    this.onAddIdentifier(code)
  }

  async loadIdentifiers() {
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
      const cards = this.cards_.filter(card => !card.user_uuid && card.format === this.format)
      this.cardsCount_ = cards.length
      this.cards_ = cards.slice(Math.max(cards.length - MAX_CARDS_IN_LIST, 0))// get last MAX_CARDS_IN_LIST cards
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

  async isCodeExists(code) {
    // Функция работает на проверку true/false
    return IdentifierModel.load(code).then(data => data).catch(() => '')
  }

  async createNewIdentifier(code) {
    this.identifierSettings_.code = code
    this.identifierSettings_.privilege = +this.identifierSettings_.privilege
    this.identifierSettings_.disposable = this.identifierSettings_.disposable === 'true'
    this.identifierSettings_.active_from = +new Date(this.identifierSettings_.active_from)
    this.identifierSettings_.active_to = +new Date(this.identifierSettings_.active_to)
    this.identifierSettings_.format = this.format

    try {
      const identifierModel = new IdentifierModel(this.identifierSettings_)
      await identifierModel.create()
    } catch (err) { this.onError_(`Ошибка при добавлении карты ${this.cardCode_}: ${err.message}`) }
  }

  async onAddIdentifier(code) {
    if (!validator.isNumeric(code, { no_symbols: true })
    || (this.format === 'barcode' && code.length !== 12)) {
      return
    }

    const identifierExists = await this.isCodeExists(code)
    if (!identifierExists) {
      await this.createNewIdentifier(code)
    }
    this.onCodeAdd_(code)
  }

  async onIdentifierSearch(query) {
    if (this.searching_) { return }

    this.searching_ = true
    try {
      const res = await IdentifierModel.search(query)
      this.cards_ = res.cards.slice(0, MAX_CARDS_IN_LIST).filter(({ format }) => format === this.format)
      this.cardsCount_ = this.cards_.length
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
          m('.col-auto', this.listen_
            ? m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off'))
            : m('button.btn.btn-outline-success.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off')),),
          m('.col', [
            m('select.custom-select.mb-2', {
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
            ]),
            m('div.d-flex', [
              m('.input-group-prepend.rounded-0', m('span.input-group-text.rounded-0', 'Формат')),
              m('select.custom-select.rounded-0',
                {
                  value: this.format,
                  oninput: m.withAttr('value', value => {
                    this.onChangeFormat(value)
                    this.format = value
                  })
                },
                [
                  m('option', { value: 'qr', }, 'QR-код'),
                  m('option', { value: 'barcode', }, 'Штрихкод'),
                  m('option', { value: 'card', }, 'Карта')])]),
            m('div.d-flex.mt-2', [
              (this.format === 'barcode' || this.format === 'qr') && m('button.btn.btn-outline-success', {
                onclick: async () => {
                  document.querySelector('.staff-cards-settings-form').style.display = 'flex'
                }
              }, 'Сгенерировать код'),
              // m('.input-group-prepend.ml-2', m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus')))
            ]),
            (this.format === 'barcode' || this.format === 'qr')
            && m('.d-flex.flex-column', [
              m('#code_container', [this.myIdentifier && !this.generatingCode_ && m(QrBarCode, { format: this.format, code: this.myIdentifier })]),
              this.myIdentifier && m(DownloadCanvasButton, {
                id: 'qr_bar_code',
                pic_name: `code_${this.myIdentifier}`,
              })
            ])
          ])
        ])
      ]),

      // Cards search input
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.flex-grow-1', {
          onsubmit: event => {
            event.preventDefault()
            this.onDetachCode()
            this.onAddIdentifier(this.cardCode_)

            if (this.format !== 'card') {
              m.mount(document.getElementById('code_container'),
                { view: () => m(QrBarCode, { format: this.format, code: this.cardCode_ }) })
            }
            this.generatingCode_ = true
          }
        }, [
          m('.input-group', [
            m('#identifier_select_status_container'),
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
                  this.cardCode_ = event.target.value
                  if (!this.cardCode_) { this.loadIdentifiers() }
                  if (this.format === 'barcode' && this.cardCode_.length !== 12) {
                    this.status_.error = 'Штрихкод должен быть 12 цифр'
                    event.target.classList.add('is-invalid')
                  } else {
                    this.status_.clear()
                  }
                  if ((!this.cardsCount_ && !validator.isNumeric(this.cardCode_, { no_symbols: true }))
                  ) {
                    this.status_.clear()
                    event.target.classList.add('is-invalid')
                  } else {
                    event.target.classList.remove('is-invalid')
                    if (this.cardCode_.length >= 1) {
                      this.onIdentifierSearch(this.cardCode_)
                    } else this.hideDropDownMenu()
                  }
                },
                onclick: async (event) => {
                  if (event.target.value) {
                    this.onIdentifierSearch(this.cardCode_)
                  } else {
                    await this.loadIdentifiers()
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
              m(VisitorsIdentifierSettingsForm, {
                on_create_code: cardSettings => {
                  this.identifierSettings_ = cardSettings
                  this.generateCode()
                },
                format: this.format,
              })
            ]) // dropdown
          ]), // input-group
        ]) // form
      ])
    ])
  }
}
