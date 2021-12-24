import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Status from '../status'
import Localized from '../../models/localiztion'

const bods = [9600, 19200, 38400, 57600, 115200]

export default class SystemOsdp {
  constructor() {
    this.localized_ = new Localized()
    this.config_ = {}
    this.status_ = new Status()
    this.loading_ = false
  }

  oncreate() {
    m.mount(document.getElementById('system_osdp_config_status'), this.status_)

    this.loadConfig()
  }

  loadConfig() {
    this.loading_ = true
    m.request({
      method: 'GET',
      url: '/api/v1/osdp/config',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(config => {
        this.config_ = config
        this.loading_ = false
        Object.keys(this.config_).forEach(key => document.getElementById(`${key}_input`).classList.remove('is-invalid'))
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/osdp' }); return }
        this.status_.error = `${this.localized_.osdpErrorLoadDataV2}: ${err.message}`
        this.loading_ = false
        m.redraw()
      })
  }

  validate() {
    let ok = true

    Object.keys(this.config_).forEach(key => {
      const value = Number.parseInt(this.config_[key], 10)
      if (Number.isNaN(value) || value < 0) {
        document.getElementById(`${key}_input`).classList.add('is-invalid')
        ok = false
      } else {
        this.config_[key] = value
      }
    })

    let value = this.config_['err-time-line1']
    if (value < 10) {
      document.getElementById('err-time-line1_input').classList.add('is-invalid')
      ok = false
    }
    value = this.config_['err-time-line2']
    if (value < 10) {
      document.getElementById('err-time-line2_input').classList.add('is-invalid')
      ok = false
    }

    return ok
  }

  setConfig() {
    if (!this.validate()) { return }

    this.loading_ = true
    m.request({
      method: 'POST',
      url: '/api/v1/osdp/config',
      data: this.config_,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.status_.success = this.localized_.osdpStatusUpdateConfigSuccess
        this.loading_ = false
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/controller/osdp' }); return }
        this.status_.error = `${this.localized_.osdpErrorUpdateConfig}: ${err.message}`
        this.loading_ = false
        m.redraw()
      })
  }

  view() {
    return m('.row', m('.col-11.col-xl-6#system_osdp_config', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', this.localized_.osdpPageTitle),
        m('.d-flex.align-items-center', [
          m('button.btn.btn-outline-dark.float-right', { type: 'button', onclick: () => this.loadConfig() }, m('i.fa.fa-sync-alt'))
        ]),
      ]),

      m('.dropdown-divider.pb-3'),

      m('#system_osdp_config_status'),

      m('form', {
        style: 'max-width: 720px',
        onsubmit: event => { event.preventDefault(); this.setConfig() }
      }, [
        m('.pb-2', [
          m('h4.pb-2', this.localized_.osdpGroupTitle1),

          // Boudrate 1
          m('.form-group.row.ml-2', [
            m('label.col-sm-4.col-form-label', this.localized_.osdpSpeedLabel),
            m('.col-sm-8', [
              m('select.custom-select#baudrate-line1_input', {
                value: this.config_['baudrate-line1'],
                oninput: m.withAttr('value', value => {
                  this.config_['baudrate-line1'] = Number.parseInt(value, 10)
                })
              }, bods.map(bod => m('option', { value: bod, selected: this.config_['baudrate-line1'] === bod }, bod)))
            ])
          ]),

          // Interval 1
          m('.form-group.row.ml-2', [
            m('label.col-sm-4.col-form-label', { for: 'interval-line1_input' }, this.localized_.osdpIntervalLabel),
            m('.col-sm-8', [
              m('input.form-control#interval-line1_input', {
                type: 'text',
                value: this.config_['interval-line1'],
                oninput: event => {
                  this.config_['interval-line1'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', this.localized_.osdpIntervalInvalidFeedback)
            ])
          ]),

          // Error 1
          m('.form-group.row.ml-2', [
            m('label.col-sm-4.col-form-label', { for: 'err-time-line1_input' }, this.localized_.osdpTimeLineLabel),
            m('.col-sm-8', [
              m('input.form-control#err-time-line1_input', {
                type: 'text',
                value: this.config_['err-time-line1'],
                oninput: event => {
                  this.config_['err-time-line1'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', this.localized_.osdpTimeLineInvalidFeedback)
            ])
          ]),

          m('h4.py-2', this.localized_.osdpGroupTitle2),

          // Boudrate 2
          m('.form-group.row.ml-2', [
            m('label.col-sm-4.col-form-label', this.localized_.osdpSpeedLabel),
            m('.col-sm-8', [
              m('select.custom-select#baudrate-line2_input', {
                value: this.config_['baudrate-line2'],
                oninput: m.withAttr('value', value => {
                  this.config_['baudrate-line2'] = Number.parseInt(value, 10)
                })
              }, bods.map(bod => m('option', { value: bod, selected: this.config_['baudrate-line2'] === bod }, bod)))
            ])
          ]),

          // Interval 2
          m('.form-group.row.ml-2', [
            m('label.col-sm-4.col-form-label', { for: 'interval-line2_input' }, this.localized_.osdpIntervalLabel),
            m('.col-sm-8', [
              m('input.form-control#interval-line2_input', {
                type: 'text',
                value: this.config_['interval-line2'],
                oninput: event => {
                  this.config_['interval-line2'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', this.localized_.osdpIntervalInvalidFeedback)
            ])
          ]),

          // Error 2
          m('.form-group.row.ml-2', [
            m('label.col-sm-4.col-form-label', { for: 'err-time-line2_input' }, this.localized_.osdpTimeLineLabel),
            m('.col-sm-8', [
              m('input.form-control#err-time-line2_input', {
                type: 'text',
                value: this.config_['err-time-line2'],
                oninput: event => {
                  this.config_['err-time-line2'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', this.localized_.osdpTimeLineInvalidFeedback)
            ])
          ]),
        ]), // card-body

        m('.dropdown-divider.mt-0.mb-4'),

        m('', [
          m('button.btn.btn-outline-primary', { type: 'submit', disabled: this.loading_ }, [
            this.loading_ ? m('.spinner-grow.spinner-grow-sm') : this.localized_.osdpButtonApply
          ])
        ])
      ]) // card
    ]))
  }
}
