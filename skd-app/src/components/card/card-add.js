import m from 'mithril'
import { DateTime } from 'luxon'
import IdentifierModel from '../../models/identifier'
import AccessEventModel from '../../models/access-event'
import AccessPoints from '../../models/access-point-v2/access-point'
import Status from '../status'
import sse from '../../services/sse-listener'
import Auth from '../../services/auth'
import ChecklistControl from '../common/mass-editor/checklist-control'
import Field from '../../models/field'
import DateTimeInput from '../date-time/date-time-input'
import QrBarCode from '../qr-bar-code'

const FORMAT_MAP = {
  qr: 'QR-код',
  card: 'Карта',
  barcode: 'Штрихкод'
}

// TODO rename to identifiers
class CardAdd {
  constructor() {
    this.status_ = new Status()
    this.newCards_ = []
    this.manualCard_ = new IdentifierModel()
    this.points_ = []
    this.point_ = null
    this.listening_ = false
    this.defaultPrivilege_ = 1
    this.defaultDisposable_ = false
    this.defaultFormat_ = 'card'
    this.defaultNoExpireDelete_ = false
    this.defaultActiveFrom_ = DateTime.local().startOf('day').toMillis()
    this.defaultActiveTo_ = DateTime.local().plus({ years: 5 }).endOf('day').toMillis()
    this.defaultComment_ = `Добавлена ${Auth.login} ${DateTime.local().toFormat('dd.MM.yyyy')}`
    this.existFormat_ = ''

    this.extPrivFieldDef = null
    this.extPrivDataDef = {
      ext_privileges: []
    }
    this.extPrivOptionsDef = null

    this.onAccess_ = data => {
      if (!this.listening_) { return }
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'UNKNOWN CARD') {
        if (this.defaultFormat_ === 'barcode' && event.card_code.length !== 12) {
          this.status_.error = 'Штрихкод должен быть 12 цифр'
          return
        }
        if (this.point_ === null || event.access_point_uuid === this.point_.uuid) {
          this.status_.clear()
          this.onNewCard(event.card_code)
        }
      }
    }

    this.manualCard_.privilege = this.defaultPrivilege_
    this.manualCard_.disposable = this.defaultDisposable_
    this.manualCard_.active_from = this.defaultActiveFrom_
    this.manualCard_.active_to = this.defaultActiveTo_
    this.manualCard_.comment = this.defaultComment_
    this.manualCard_.format = this.defaultFormat_
    this.manualCard_.ext_privileges = [...this.extPrivDataDef.ext_privileges]
    this.manualCard_.no_expire_delete = this.defaultNoExpireDelete_

    this.operationSuccess_ = false
  }

  async oninit() {
    try {
      await IdentifierModel.loadDescriptions()
      this.extPrivFieldDef = new Field('ext_privileges', 'Доп. привилегии', ChecklistControl, {
        values: IdentifierModel.EXT_PRIVILEGES
      })
    } catch (err) {
      this.status_.error = `Ошибка при загрузке данных: ${err.message}`
    }

    this.extPrivOptionsDef = {
      field: this.extPrivFieldDef,
      fieldObject: this.extPrivDataDef,
      isSelectable: false,
      onchange: () => {
        this.manualCard_.ext_privileges = [...this.extPrivDataDef.ext_privileges]
      }
    }
  }

  oncreate() {
    m.mount(document.getElementById('card_add_status_container'), this.status_)
    sse.subscribe('access', this.onAccess_)

    AccessPoints.loadAll()
      .then(points => {
        this.points_ = points.filter(point => point.identification_method !== 'card_and_pin' && point.side_a_identification_method !== 'card_and_pin' && point.side_b_identification_method !== 'card_and_pin')
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login/', { redirect: '/cards/add' }); return }
        this.status_.error = `Не удалось загрузить точки прохода: ${err.message}`
      })
  }

  onremove() {
    sse.unsubscribe('access', this.onAccess_)
  }

  onNewCard(code) {
    if (this.newCards_.find(card => card.code === code)) { return }

    this.newCards_.push(new IdentifierModel({
      code: code.toString(),
      privilege: this.defaultPrivilege_,
      disposable: this.defaultDisposable_,
      active_from: this.defaultActiveFrom_,
      active_to: this.defaultActiveTo_,
      no_expire_delete: this.defaultNoExpireDelete_,
      comment: this.defaultComment_,
      format: this.defaultFormat_,
      ext_privileges: [...this.extPrivDataDef.ext_privileges]
    }))
    m.redraw()
  }

  validate(card, id) {
    let ok = true
    if (card.code.length !== 12 && card.format === 'barcode') {
      document.getElementById(`card_code_${id}`).classList.add('is-invalid')
      ok = false
    }
    if (!card.code) {
      document.getElementById(`card_code_${id}`).classList.add('is-invalid')
      ok = false
    }

    if (!card.privilege) {
      document.getElementById(`card_privilege_${id}`).classList.add('is-invalid')
      ok = false
    }

    return ok
  }

  onRemoveCard(card) {
    this.newCards_ = this.newCards_.filter(item => item.code !== card.code)
  }

  onAddManualCard() {
    this.operationSuccess_ = false
    if (!this.validate(this.manualCard_, 'manual_card')) {
      return
    }

    if (this.newCards_.some(card => card.code === this.manualCard_.code)) { return }

    this.newCards_.push(this.manualCard_)

    this.manualCard_ = new IdentifierModel()
    this.manualCard_.privilege = this.defaultPrivilege_
    this.manualCard_.disposable = this.defaultDisposable_
    this.manualCard_.active_from = this.defaultActiveFrom_
    this.manualCard_.active_to = this.defaultActiveTo_
    this.manualCard_.format = this.defaultFormat_
    this.manualCard_.comment = this.defaultComment_
    this.manualCard_.no_expire_delete = this.defaultNoExpireDelete_
    this.manualCard_.ext_privileges = [...this.extPrivDataDef.ext_privileges]
    this.operationSuccess_ = true
  }

  createCardForm(card) {
    const manual = card === this.manualCard_
    const id = manual ? 'manual_card' : card.code
    const tag = manual ? 'form' : ''

    const extPrivField = new Field('ext_privileges', 'Доп.привилегии', ChecklistControl, {
      values: IdentifierModel.EXT_PRIVILEGES
    })

    const extPrivOptions = {
      field: extPrivField,
      fieldObject: {
        ext_privileges: card.ext_privileges
      },
      isSelectable: false
    }

    let feedbackText = ''
    if (card.code.length !== 12 && card.format === 'barcode') {
      feedbackText = 'Штрихкод должен быть 12 цифр'
    } else {
      feedbackText = card.code ? `Введите уникальное число (${this.existFormat_} уже существует)` : 'Введите уникальное число'
    }

    return m(`${tag}.card.shadow#add_card_form_${id}`, {
      onsubmit: event => { event.preventDefault(); this.onAddManualCard() }
    }, [
      manual ? m('h4.card-header', 'Ручной ввод идентификатора') : null,
      m('.card-body', [
        // Card code
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Код идентификатора')),
          m(`input.form-control#card_code_${id}`, {
            type: 'text',
            autocomplete: 'off',
            value: card.code,
            readonly: !manual,
            oninput: event => {
              const value = event.target.value.replace(/^0+/, '')
              card.code = value.replaceAll(/[^0-9]/g, '')

              const codeFind = this.newCards_.find(item => {
                const isCodeExist = item.code === value
                if (isCodeExist) {
                  this.existFormat_ = FORMAT_MAP[item.format]
                }
                return isCodeExist
              })

              const isInvalidBarcode = card.format === 'barcode' && event.target.value.length !== 12

              if ((manual && codeFind) || isInvalidBarcode) {
                event.target.classList.add('is-invalid')
              } else {
                event.target.classList.remove('is-invalid')
              }
            }
          }),
          m('.invalid-feedback', feedbackText)
        ]),

        // Card privilege
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Уровень привилегий')),
          m(`input.form-control#card_privilege_${id}`, {
            type: 'text',
            value: card.privilege,
            oninput: event => {
              card.privilege = event.target.value
              event.target.classList.remove('is-invalid')
            }
          }),
          m('.invalid-feedback', 'Введите число'),
        ]),

        // Format
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип')),
          m(`select.custom-select#identifier_format_${id}`, {
            value: card.format,
            oninput: m.withAttr('value', value => {
              card.format = value
              if (card.format === 'card') {
                card.active_to = DateTime.local().plus({ years: 5 }).endOf('day').toMillis()
              } else {
                card.active_to = DateTime.local().plus({ days: 1 }).endOf('day').toMillis()
              }
              m.redraw()
            })
          }, [
            m('option', { value: 'qr' }, 'QR-код'),
            m('option', { value: 'barcode' }, 'Штрихкод'),
            m('option', { value: 'card' }, 'Карта')
          ])
        ]),

        // Disposable
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Категория')),
          m(`select.custom-select#card_disposable_${id}`, {
            value: card.disposable,
            oninput: m.withAttr('value', value => { card.disposable = value === 'true' })
          }, [
            m('option', { value: 'false', selected: card.disposable }, 'Многоразовый'),
            m('option', { value: 'true', selected: card.disposable }, 'Разовый')
          ])
        ]),

        m('.input-group.mb-1', [
          // From
          m('.input-group-prepend', m('span.input-group-text', 'Действует с')),
          m(DateTimeInput, {
            date_time: DateTime.fromMillis(card.active_from),
            on_change: dt => {
              card.active_from = dt.startOf('day').toMillis()
            },
            mode: 'date'
          })
        ]),

        m('.input-group.mb-1', [
          // To
          m('.input-group-prepend', m('span.input-group-text', 'По')),
          m(DateTimeInput, {
            date_time: DateTime.fromMillis(card.active_to),
            on_change: dt => {
              card.active_to = dt.endOf('day').toMillis()
            },
            mode: 'date',
            min_date_time: card.active_from,
            max_date_time: card.active_to
          })
        ]),

        // Comment
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m(`input.form-control#card_comment_${id}`, {
            type: 'text',
            value: card.comment,
            oninput: m.withAttr('value', value => {
              card.comment = value
            })
          })
        ]),

        card.format !== 'card' && m('label.checklist-item.d-flex.p-1', [
          m('.checkbox-wrapper.p-1', m('input', {
            type: 'checkbox',
            value: card.no_expire_delete,
            checked: card.no_expire_delete,
            onchange: (e) => { card.no_expire_delete = e.target.checked },
          })),
          m('.text-wrapper.p-1', {
          }, 'Не удалять по истечению срока')
        ]),

        // Ext privileges
        card.format === 'card' ? m(ChecklistControl, extPrivOptions) : !manual && m(QrBarCode, { format: card.format, code: card.code }),

        manual
          ? m('button.btn.btn-block.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus'))
          : m('button.btn.btn-block.btn-outline-danger', { type: 'button', onclick: () => this.onRemoveCard(card) }, m('i.fa.fa-times')),
      ]) // card-body
    ]) // card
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
          if (!this.newCards_.length) { this.status_.success = 'Все идентификаторы успешно добавлены' }
          m.redraw()
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login', { redirect: '/cards/add' }); return }
          this.status_.error = `Не удалось добавить карту ${card.code}: ${err.message}`
          m.redraw()
        })
    })
  }

  createApInteractive() {
    return m('.card.shadow', [
      m('.card-header', m('h4', 'Автоматизация ввода')),
      m('form.card-body', {
        onsubmit: event => { event.preventDefault(); this.listening_ = !this.listening_ }
      }, [
        m('.card-title', m('h6', 'Параметры по-умолчанию')),

        // Privilege
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Уровень привилегий')),
          m('input.form-control#default_privilege', {
            type: 'text',
            value: this.defaultPrivilege_,
            oninput: event => {
              this.defaultPrivilege_ = event.target.value
              const value = Number.parseInt(this.defaultPrivilege_, 10)
              if (Number.isNaN(value)) {
                event.target.classList.add('is-invalid')
              } else {
                this.defaultPrivilege_ = value
                this.manualCard_.privilege = value
                event.target.classList.remove('is-invalid')
              }
            }
          })
        ]),

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип')),
          m('select.custom-select#identifier_format', {
            value: this.defaultFormat_,
            oninput: m.withAttr('value', value => {
              this.defaultFormat_ = value
              this.manualCard_.format = this.defaultFormat_
              if (this.defaultFormat_ === 'card') {
                this.defaultActiveTo_ = DateTime.local().plus({ years: 5 }).endOf('day').toMillis()
              } else {
                this.defaultActiveTo_ = DateTime.local().plus({ days: 1 }).endOf('day').toMillis()
              }
              this.manualCard_.active_to = this.defaultActiveTo_
              m.redraw()
            })
          }, [
            m('option', { value: 'qr' }, 'QR-код'),
            m('option', { value: 'barcode' }, 'Штрихкод'),
            m('option', { value: 'card' }, 'Карта')
          ])
        ]),

        // Disposable
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Категория')),
          m('select.custom-select#card_disposable_default', {
            value: this.defaultDisposable_,
            oninput: m.withAttr('value', value => {
              this.defaultDisposable_ = value === 'true'
              this.manualCard_.disposable_ = this.defaultDisposable_
            })
          }, [
            m('option', { value: 'false', selected: this.defaultDisposable_ }, 'Многоразовый'),
            m('option', { value: 'true', selected: this.defaultDisposable_ }, 'Разовый')
          ])
        ]),

        m('.input-group.mb-1', [
          // From
          m('.input-group-prepend', m('span.input-group-text', 'Действует с')),
          m(DateTimeInput, {
            date_time: DateTime.fromMillis(this.defaultActiveFrom_),
            on_change: dt => {
              this.defaultActiveFrom_ = dt.startOf('day').toMillis()
              this.manualCard_.active_from = this.defaultActiveFrom_
            },
            mode: 'date'
          })
        ]),
        m('.input-group.mb-1', [
          // To
          m('.input-group-prepend', m('span.input-group-text', 'По')),
          m(DateTimeInput, {
            date_time: DateTime.fromMillis(this.defaultActiveTo_),
            on_change: dt => {
              this.defaultActiveTo_ = dt.endOf('day').toMillis()
              this.manualCard_.active_to = this.defaultActiveTo_
            },
            mode: 'date',
            min_date_time: this.defaultActiveFrom_,
            max_date_time: this.defaultActiveTo_
          })
        ]),

        // Comment
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m('input.form-control#card_comment_default', {
            type: 'text',
            value: this.defaultComment_,
            oninput: m.withAttr('value', value => {
              this.defaultComment_ = value
              this.manualCard_.comment = value
            })
          })
        ]),

        this.defaultFormat_ !== 'card' && m('label.checklist-item.d-flex.p-1', [
          m('.checkbox-wrapper.p-1', m('input', {
            type: 'checkbox',
            value: this.defaultNoExpireDelete_,
            checked: this.defaultNoExpireDelete_,
            onchange: (e) => {
              this.defaultNoExpireDelete_ = e.target.checked
              this.manualCard_.no_expire_delete = this.defaultNoExpireDelete_
            },
          })),
          m('.text-wrapper.p-1', {
          }, 'Не удалять по истечению срока')
        ]),

        this.defaultFormat_ === 'card' ? m(ChecklistControl, this.extPrivOptionsDef) : m('', [
          m('button.btn.btn-outline-success.mb-2', {
            onclick: async (event) => {
              event.preventDefault()
              const code = (await IdentifierModel.generateCode(this.defaultFormat_)).toString()
              m.mount(document.getElementById('code_container'),
                { view: () => m(QrBarCode, { format: this.defaultFormat_, code }) })
              this.onNewCard(code)
            }
          }, 'Сгенерировать код'),

          m('#code_container'),
        ]),

        m('.card-title', m('h6', 'Получать с точки прохода')),

        m('.input-group', { style: 'display: flex;' }, [
          // m('.input-group-prepend', [
          //   this.listening_
          //     ? m('button.btn.btn-block.btn-outline-danger', { type: 'submit' }, m('i.fa.fa-power-off'))
          //     : m('button.btn.btn-block.btn-outline-success', { type: 'submit' }, m('i.fa.fa-power-off')),
          // ]),
          m('.custom-control.custom-switch', { style: 'align-self: center;' }, [
            m('input', {
              type: 'checkbox',
              class: 'custom-control-input',
              id: 'read_card_toggle',
              checked: this.listening_,
              onclick: () => {
                this.listening_ = !this.listening_
              }
            }),
            m('label.custom-control-label', { for: 'read_card_toggle' }, ''),
          ]),
          m('select.custom-select', {
            value: this.point_ ? this.point_.uuid : '',
            oninput: m.withAttr('value', value => {
              if (!value) { this.point_ = null } else { this.point_ = this.points_.find(point => point.uuid === value) }
            })
          }, [
            m('option', { value: '', selected: this.point_ === null }, 'Все точки прохода'),
            this.points_.map(point => m('option', { value: point.uuid, selectd: this.point_ && this.point_.uuid === point.uuid }, point.name))
          ]),
        ]),

        m('button.btn.btn-block.btn-outline-dark.mt-4', {
          type: 'button',
          style: this.newCards_.length ? '' : 'display: none',
          onclick: () => this.onCardsCreate()
        }, 'Сохранить добавленные идентификаторы в систему')
      ]) // card-body
    ]) // card
  }

  view() {
    return m('#card_add_component', [
      m('#card_add_status_container'),

      m('.row.card_container', [
        m('.row.mb-4.col-xl-7', [
          m('.col-lg-11.col-xl-13.pr-5', this.createApInteractive()),
        ]),

        m('.row.mb-4.col-xl-5', [
          m('.col-lg-12', [
            this.operationSuccess_ ? m('#operation_success') : null,
            m('.row', [
              m('.col-xl-12.mb-2', this.createCardForm(this.manualCard_)),
            ])]),
        ]),
      ]),

      m('.row', [
        this.newCards_.map(card => m('.col-xl-6.mb-4', { key: card.code }, this.createCardForm(card)))
      ])
    ])
  }
}

export default CardAdd
