import m from 'mithril'
import { DateTime } from 'luxon'
import CardModel from '../../models/card'
import AccessEventModel from '../../models/access-event'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import Status from '../status'
import sse from '../../services/sse-listener'
import Auth from '../../services/auth'
import ExpireTimePicker from '../date-time/expire-time-picker'
import ChecklistControl from '../common/mass-editor/checklist-control'
import Field from '../../models/field'
import Localized from '../../models/localiztion'

class CardAdd {
  constructor() {
    this.localized_ = new Localized()
    this.status_ = new Status()
    this.newCards_ = []
    this.manualCard_ = new CardModel()
    this.points_ = []
    this.point_ = null
    this.listening_ = false
    this.defaultPrivilege_ = 1
    this.defaultDisposable_ = false
    this.defaultExpire_ = DateTime.local().plus({ years: 5 }).endOf('day').toMillis()
    this.defaultComment_ = `${this.localized_.globalAddedComment} ${Auth.login} ${DateTime.local().toFormat('dd.MM.yyyy')}`

    this.extPrivFieldDef = null
    this.extPrivDataDef = {
      ext_privileges: []
    }
    this.extPrivOptionsDef = null

    this.onAccess_ = data => {
      if (!this.listening_) { return }
      const event = new AccessEventModel(JSON.parse(data))
      if (event.reason === 'UNKNOWN CARD') {
        if (this.point_ === null || event.access_point_uuid === this.point_.uuid) {
          this.onNewCard(event.card_code)
        }
      }
    }

    this.manualCard_.privilege = this.defaultPrivilege_
    this.manualCard_.disposable = this.defaultDisposable_
    this.manualCard_.expire = this.defaultExpire_
    this.manualCard_.comment = this.defaultComment_
    this.manualCard_.ext_privileges = [...this.extPrivDataDef.ext_privileges]

    this.operationSuccess_ = false
  }

  async oninit() {
    try {
      await CardModel.loadDescriptions()
      this.extPrivFieldDef = new Field('ext_privileges', this.localized_.cardExtPrivilegesInputLabel, ChecklistControl, {
        values: CardModel.EXT_PRIVILEGES
      })
    } catch (err) {
      this.status_.error = `${this.localized_.cardErrorDataLoad}: ${err.message}`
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

    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points.filter(point => point.identification_method !== 'card_and_pin' && point.side_a_identification_method !== 'card_and_pin' && point.side_b_identification_method !== 'card_and_pin')
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login/', { redirect: '/cards/add' }); return }
        this.status_.error = `${this.localized_.cardErrorAccessPointLoad}: ${err.message}`
      })
  }

  onremove() {
    sse.unsubscribe('access', this.onAccess_)
  }

  onNewCard(code) {
    if (this.newCards_.find(card => card.code === code)) { return }

    this.newCards_.push(new CardModel({
      code: code.toString(),
      privilege: this.defaultPrivilege_,
      disposable: this.defaultDisposable_,
      expire: this.defaultExpire_,
      comment: this.defaultComment_,
      ext_privileges: [...this.extPrivDataDef.ext_privileges]
    }))
    m.redraw()
  }

  validate(card, id) {
    let ok = true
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

    this.manualCard_ = new CardModel()
    this.manualCard_.privilege = this.defaultPrivilege_
    this.manualCard_.disposable = this.defaultDisposable_
    this.manualCard_.expire = this.defaultExpire_
    this.manualCard_.comment = this.defaultComment_
    this.manualCard_.ext_privileges = [...this.extPrivDataDef.ext_privileges]
    this.operationSuccess_ = true
  }

  createCardForm(card) {
    const manual = card === this.manualCard_
    const id = manual ? 'manual_card' : card.code
    const tag = manual ? 'form' : ''

    const extPrivField = new Field('ext_privileges', this.localized_.cardExtPrivilegesInputLabel, ChecklistControl, {
      values: CardModel.EXT_PRIVILEGES
    })

    const extPrivOptions = {
      field: extPrivField,
      fieldObject: {
        ext_privileges: card.ext_privileges
      },
      isSelectable: false
    }

    return m(`${tag}.card.shadow#add_card_form_${id}`, {
      onsubmit: event => { event.preventDefault(); this.onAddManualCard() }
    }, [
      m('.card-body', [
        // Card code
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardCodeInputLabel)),
          m(`input.form-control#card_code_${id}`, {
            type: 'text',
            autocomplete: 'off',
            value: card.code,
            readonly: !manual,
            oninput: event => {
              const value = event.target.value.replace(/^0+/, '')
              card.code = value.replaceAll(/[^0-9]/g, '')
              if (manual && this.newCards_.find(item => item.code === value)) {
                event.target.classList.add('is-invalid')
              } else {
                event.target.classList.remove('is-invalid')
              }
            }
          }),
          m('.invalid-feedback', this.localized_.cardCodeInputInvalidFeedback),
        ]),

        // Card privilege
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardPrivilegeInputLabel)),
          m(`input.form-control#card_privilege_${id}`, {
            type: 'text',
            value: card.privilege,
            oninput: event => {
              card.privilege = event.target.value
              event.target.classList.remove('is-invalid')
            }
          }),
          m('.invalid-feedback', this.localized_.cardPrivilegeInvalidFeedback),
        ]),

        // Disposable
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardDisposableInputLabel)),
          m(`select.custom-select#card_disposable_${id}`, {
            value: card.disposable,
            oninput: m.withAttr('value', value => { card.disposable = value === 'true' })
          }, [
            m('option', { value: 'false', selected: card.disposable }, this.localized_.cardDisposableValueFalse),
            m('option', { value: 'true', selected: card.disposable }, this.localized_.cardDisposableValueTrue)
          ])
        ]),

        // Expire
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardExpireInputLabel)),
          m(ExpireTimePicker, {
            expire: card.expire,
            on_input_cb: expire => { card.expire = expire }
          })
        ]),

        // Comment
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardCommentInputLabel)),
          m(`input.form-control#card_comment_${id}`, {
            type: 'text',
            value: card.comment,
            oninput: m.withAttr('value', value => {
              card.comment = value
            })
          })
        ]),

        // Ext privileges
        m(ChecklistControl, extPrivOptions),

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
          if (!this.newCards_.length) { this.status_.success = this.localized_.cardCreateStatusSuccess }
          m.redraw()
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login', { redirect: '/cards/add' }); return }
          this.status_.error = `${this.localized_.cardCreateStatusError} ${card.code}: ${err.message}`
          m.redraw()
        })
    })
  }

  createApInteractive() {
    return m('.card.shadow', [
      m('.card-header', m('h4', this.localized_.cardFormHeader)),
      m('form.card-body', {
        onsubmit: event => { event.preventDefault(); this.listening_ = !this.listening_ }
      }, [
        m('.card-title', m('h6', this.localized_.cardFormDefaultPropTitle)),

        // Privilege
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardPrivilegeInputLabel)),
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

        // Disposable
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardDisposableInputLabelLong)),
          m('select.custom-select#card_disposable_default', {
            value: this.defaultDisposable_,
            oninput: m.withAttr('value', value => {
              this.defaultDisposable_ = value === 'true'
              this.manualCard_.disposable_ = this.defaultDisposable_
            })
          }, [
            m('option', { value: 'false', selected: this.defaultDisposable_ }, this.localized_.cardDisposableValueFalse),
            m('option', { value: 'true', selected: this.defaultDisposable_ }, this.localized_.cardDisposableValueTrue)
          ])
        ]),

        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardExpireInputLabel)),
          m(ExpireTimePicker, {
            expire: this.defaultExpire_,
            on_input_cb: expire => {
              this.defaultExpire_ = expire
              this.manualCard_.expire = this.defaultExpire_
            }
          })
        ]),

        // Comment
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('span.input-group-text', this.localized_.cardCommentInputLabel)),
          m('input.form-control#card_comment_default', {
            type: 'text',
            value: this.defaultComment_,
            oninput: m.withAttr('value', value => {
              this.defaultComment_ = value
              this.manualCard_.comment = value
            })
          })
        ]),

        // Ext privileges
        m(ChecklistControl, this.extPrivOptionsDef),

        m('.card-title', m('h6', this.localized_.cardFormSetReaderTitle)),

        m('.input-group', [
          m('.input-group-prepend', [
            this.listening_
              ? m('button.btn.btn-block.btn-outline-danger', { type: 'submit' }, m('i.fa.fa-power-off'))
              : m('button.btn.btn-block.btn-outline-success', { type: 'submit' }, m('i.fa.fa-power-off')),
          ]),
          m('select.custom-select', {
            value: this.point_ ? this.point_.uuid : '',
            oninput: m.withAttr('value', value => {
              if (!value) { this.point_ = null } else { this.point_ = this.points_.find(point => point.uuid === value) }
            })
          }, [
            m('option', { value: '', selected: this.point_ === null }, this.localized_.cardSetAllReaderValue),
            this.points_.map(point => m('option', { value: point.uuid, selectd: this.point_ && this.point_.uuid === point.uuid }, point.name))
          ]),
        ]),

        m('button.btn.btn-block.btn-outline-dark.mt-4', {
          type: 'button',
          style: this.newCards_.length ? '' : 'display: none',
          onclick: () => this.onCardsCreate()
        }, this.localized_.cardSaveButton)
      ]) // card-body
    ]) // card
  }

  view() {
    return m('#card_add_component', [
      m('#card_add_status_container'),

      m('.row.mb-4', [
        m('.col-lg-11.col-xl-6', this.createApInteractive()),
      ]),

      m('.row.mb-4', [
        m('.col-lg-11', [
          this.operationSuccess_ ? m('#operation_success') : null,
          m('.row', [
            m('.col-xl-4.mb-2', this.createCardForm(this.manualCard_)),
            this.newCards_.map(card => m('.col-lg-4.mb-2', { key: card.code }, this.createCardForm(card)))
          ])]),
      ])
    ])
  }
}

export default CardAdd
