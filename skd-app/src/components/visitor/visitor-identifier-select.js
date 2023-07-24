import m from 'mithril'
import jquery from 'jquery'
import validator from 'validator'
import { DateTime } from 'luxon'
import IdentifierModel from '../../models/identifier'
import AccessEventModel from '../../models/access-event'
import AccessPoints from '../../models/access-point-v2/access-point'
import listener from '../../services/sse-listener'
import QrBarCode from '../qr-bar-code'
import Status from '../status'
import VisitorsIdentifierSettingsForm from './visitor-identifier-settings-form'
import DownloadButton from '../download-button'
import PrintButton from '../print-button'

const MAX_CARDS_IN_LIST = 10

// TODO: Вынести одинаковую логику и стили для staff и visitor
export default class VisitorsIdentifierSelect {
  constructor() {
    this.identifiersCount_ = 0
    this.identifiers = []

    this.onError_ = () => {}
    this.onSuccess_ = () => {}
    this.onCodeAdd_ = () => {}
    this.onDetachCode = () => {}
    this.getIdentifierSettings = () => {}

    this.status_ = new Status()

    this.code_ = ''
    this.searching_ = false

    this.points_ = []
    this.point_ = null
    this.format = 'qr'
    this.identifierCode = ''
    this.changingFormat = false
    this.generatingCode = false
    this.identifierSettings_ = {
      code: '',
      format: this.format,
      privilege: 1,
      disposable: false,
      active_from: DateTime.local().startOf('day').toMillis(),
      active_to: DateTime.local().startOf('day').toMillis(),
      comment: '',
      user_uuid: '',
      ext_privileges: []
    }

    this.onAccess_ = data => {
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'NO CARD USER' || event.reason === 'UNKNOWN CARD') {
        if (!this.point_ || this.point_.uuid === event.access_point_uuid) {
          this.code_ = event.card_code.toString()
          document.getElementById('cards_select_input').focus()
          m.redraw()
        }
      }
    }
  }

  oncreate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onSuccess_ = vnode.attrs.on_success_cb || this.onSuccess_
    this.onCodeAdd_ = vnode.attrs.on_code_add_cb || this.onCodeAdd_
    this.format = vnode.attrs.format || this.format
    this.identifierCode = vnode.attrs.code || this.identifierCode
    this.onDetachCode = vnode.attrs.on_detach_code || (() => {})
    this.getIdentifierSettings = vnode.attrs.get_settings || (() => {})

    setTimeout(() => {
      m.mount(document.getElementById('identifier_select_status_container'), this.status_)
    })

    const dd = jquery('#cards_select_dropdown')
    dd.on('shown.bs.dropdown', () => m.redraw())
    dd.on('hidden.bs.dropdown', () => m.redraw())

    this.loadIdentifiers()
      .then(() => AccessPoints.loadAll())
      .then(points => {
        this.points_ = points.filter(point => point.identification_method !== 'card_and_pin' && point.side_a_identification_method !== 'card_and_pin' && point.side_b_identification_method !== 'card_and_pin')
        m.redraw()
      })
      .catch(err => this.onError_(err))

    setTimeout(() => {
      document.getElementById('cards_select_input').addEventListener('focusout', () => {
        setTimeout(this.hideDropDownMenu, 250)
      })
    })
  }

  onremove() {
    listener.unsubscribe('access', this.onAccess_)
  }

  onupdate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onSuccess_ = vnode.attrs.on_success_cb || this.onSuccess_
    this.onCodeAdd_ = vnode.attrs.on_card_add_cb || this.onCodeAdd_
    if (!this.changingFormat) {
      this.format = vnode.attrs.format || this.format
    }
    this.onDetachCode = vnode.attrs.on_detach_code || (() => {})
    this.getIdentifierSettings = vnode.attrs.get_settings || (() => {})
    this.identifierCode = vnode.attrs.code || ''
  }

  async generateCode() {
    try {
      const code = (await IdentifierModel.generateCode(this.format)).toString()
      this.drawCodeControls(this.format, code)
      await this.onAddIdentifier(code)
      this.onSuccess_('Код успешно сгенерирован и добавлен')
    } catch (err) {
      this.onError_(`Ошибка генерации кода  ${err.message}`)
    }
  }

  async loadIdentifiers() {
    if (this.searching_) { return }
    this.searching_ = true
    try {
      const count = await IdentifierModel.count()
      if (!count) this.searching_ = false
      const pages = Math.ceil(count / IdentifierModel.PAGE_SIZE)
      if (!pages) { return }
      if (pages < 2) { this.identifiers = await IdentifierModel.loadPage(1) } else {
        this.identifiers = await IdentifierModel.loadPage(pages - 1)
        Array.prototype.push.apply(this.identifiers, await IdentifierModel.loadPage(pages))
      }
      const cards = this.identifiers.filter(card => !card.user_uuid && card.format === this.format)
      this.cardsCount_ = cards.length
      this.identifiers = cards.slice(Math.max(cards.length - MAX_CARDS_IN_LIST, 0))// get last MAX_CARDS_IN_LIST cards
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

  showCardSettingsButton(code = '') {
    const element = document.querySelector('.staff-cards-select_show-settings-btn')
    // /\D/.test(code) - проверка на наличие только цифр в коде карты
    if (code && !/\D/.test(code)) element.style.display = 'flex'
    else element.style.display = 'none'
  }

  async getIdentifier(code) {
    // Функция работает на проверку true/false
    return IdentifierModel.load(code).then(data => data).catch(() => '')
  }

  async createNewIdentifier(code) {
    this.identifierSettings_.format = this.format
    const settings = this.getIdentifierSettings(this.identifierSettings_)
    settings.code = code

    const identifierModel = new IdentifierModel(settings)
    await identifierModel.create()
  }

  async onAddIdentifier(code, identifierExists) {
    try {
      if (!identifierExists) {
        await this.createNewIdentifier(code)
      }
      this.showCardSettingsButton()
      return this.onCodeAdd_(code, this.format)
    } catch (err) {
      this.onError_(`Ошибка при добавлении идентификатора ${code}: ${err.message}`)
      return Promise.reject()
    }
  }

  async onIdentifierSearch(query) {
    if (this.searching_) { return }

    this.searching_ = true
    try {
      const res = await IdentifierModel.search(query)
      this.identifiers = res.identifiers.slice(0, MAX_CARDS_IN_LIST).filter(({ format }) => format === this.format)
      this.identifiersCount_ = this.identifiers.length
      if (this.identifiersCount_) this.showDropDownMenu()
      else this.hideDropDownMenu()

      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/visitors' }); return }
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

  drawCodeControls(format, code) {
    if (this.format !== 'card') {
      m.mount(document.getElementById('code_container'),
        {
          view: () => [m(QrBarCode, { format, code }),
            m('.d-flex.flex-row', [
              m(PrintButton, {
                id: 'qr_bar_code',
                additionalClasses: '.mr-1',
                format: this.format,
              }),
              m(DownloadButton, {
                id: 'qr_bar_code',
                pic_name: `code_${this.code_}`,
              })])]
        })
    }
  }

  view() {
    return m('', [
      // Access ponint listener controls
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('.form-row', [
          m('.col-auto',
            // this.listen_
            //   ? m('button.btn.btn-outline-danger.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off'))
            //   : m('button.btn.btn-outline-success.mr-2', { type: 'button', onclick: () => this.onToggleListen() }, m('i.fa.fa-power-off')),
            m('.custom-control.custom-switch', { style: 'margin-top: 10px;' }, [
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
              m('.input-group-prepend.rounded-0', m('span.input-group-text.rounded-0', 'Тип')),
              m('select.custom-select.rounded-0',
                {
                  value: this.format,
                  oninput: m.withAttr('value', value => {
                    this.changingFormat = true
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
                  this.generatingCode = true
                  document.querySelector('.staff-cards-settings-form').style.display = 'flex'
                }
              }, 'Сгенерировать код'),
            ]),
            m('.d-flex.flex-column', [
              m('#code_container')
            ])
          ])
        ])
      ]),

      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.flex-grow-1', {
          onsubmit: async (event) => {
            event.preventDefault()
            if (!validator.isNumeric(this.code_, { no_symbols: true })
            || (this.format === 'barcode' && this.code_.length !== 12)) {
              return
            }

            const identifier = await this.getIdentifier(this.code_)
            if (identifier.user_uuid) {
              this.status_.error = 'Идентификатор уже подключен к пользователю'
              return
            }

            if (identifier && identifier.format !== this.format) {
              this.status_.error = 'Идентифкатор неверного формата'
              return
            }

            this.status_.clear()

            if (identifier) {
              await this.onDetachCode()
              await this.onAddIdentifier(this.code_, identifier)
              this.drawCodeControls(this.format, this.code_)
              this.code_ = ''
            } else {
              this.generatingCode = false
              // Обработка для создания нового идентификатора через модальное окно
              document.querySelector('.staff-cards-settings-form').style.display = 'flex'
            }
          }
        }, [
          m('#identifier_select_status_container'),
          m('.input-group', [
            m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus'))),
            m('.dropup#cards_select_dropdown.flex-grow-1', [
              m('input.form-control#cards_select_input', {
                type: 'text',
                value: this.code_,
                autocomplete: 'off',
                required: true,
                oninput: async event => {
                  this.code_ = event.target.value.replace(/^0+/, '')
                  const identifier = await this.getIdentifier(this.code_)
                  if (!this.code_ || identifier) {
                    this.showCardSettingsButton()
                  } else {
                    this.showCardSettingsButton(this.code_)
                  }
                  if (!this.code_) { this.loadIdentifiers() }
                  if (this.format === 'barcode' && this.code_.length !== 12) {
                    this.status_.error = 'Штрихкод должен быть 12 цифр'
                    event.target.classList.add('is-invalid')
                  } else {
                    this.status_.clear()
                  }
                  if ((!this.identifiersCount_ && !validator.isNumeric(this.code_, { no_symbols: true }))) {
                    event.target.classList.add('is-invalid')
                  } else {
                    event.target.classList.remove('is-invalid')
                    if (this.code_.length >= 1) {
                      this.onIdentifierSearch(this.code_)
                    } else this.hideDropDownMenu()
                  }
                },
                onclick: async (event) => {
                  if (event.target.value) {
                    this.onIdentifierSearch(this.code_)
                  } else {
                    await this.loadIdentifiers()
                    if (this.identifiers.length > 0) {
                      this.showDropDownMenu()
                    }
                  }
                }
              }),
              m('.dropdown-menu.shadow#cards_select_dropdown_menu', { type: 'button' }, [
                this.identifiers.map(card => m('a.dropdown-item[href=#]', {
                  class: card.user_uuid ? 'disabled' : '',
                  onclick: event => {
                    event.preventDefault()
                    this.code_ = card.code
                    document.getElementById('cards_select_input').focus()
                    document.getElementById('cards_select_input').classList.remove('is-invalid')
                  }
                }, card.description)),
                this.identifiersCount_ > MAX_CARDS_IN_LIST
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
                  if (!validator.isNumeric(this.code_, { no_symbols: true })
                  || (this.format === 'barcode' && this.code_.length !== 12)) {
                    return
                  }
                  this.generatingCode = false
                  document.querySelector('.staff-cards-settings-form').style.display = 'flex'
                }
              }, [m('i.fa.fa-cog.staff-cards-select_show-settings-icon')]),
              m(VisitorsIdentifierSettingsForm, {
                on_button_press: async (cardSettings) => {
                  this.identifierSettings_ = { ...cardSettings }
                  this.status_.clear()
                  const identifier = await this.getIdentifier(this.code_)
                  await this.onDetachCode()
                  const container = document.getElementById('code_container')
                  if (container) {
                    m.mount(container, null)
                  }
                  if (this.generatingCode) {
                    await this.generateCode()
                  } else {
                    await this.onAddIdentifier(String(+this.code_), identifier)
                    this.drawCodeControls(this.format, this.code_)
                    this.code_ = ''
                  }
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
