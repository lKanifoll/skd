'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'
import Status from '../status'

const bods = [9600, 19200, 38400, 57600, 115200]

export default class SystemOsdp {
  constructor() {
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
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(config => {
        this.config_ = config
        this.loading_ = false
        Object.keys(this.config_).forEach(key => document.getElementById(key + '_input').classList.remove('is-invalid'))
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/osdp' }) }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
        this.loading_ = false
        m.redraw()
      })
  }

  validate() {
    let ok = true

    Object.keys(this.config_).forEach(key => {
      const value = Number.parseInt(this.config_[key])
      if (Number.isNaN(value) || value < 0) {
        document.getElementById(key + '_input').classList.add('is-invalid')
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
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.status_.success = `Конфигурация успешно установлена`
        this.loading_ = false
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/osdp' }) }
        this.status_.error = `Не удалось установить конфигурацию: ${err.message}`
        this.loading_ = false
        m.redraw()
      })
  }

  view() {
    return m('system_osdp_config', [
      m('#system_osdp_config_status'),
      m('form.card.shadow', {
        style: 'max-width: 720px',
        onsubmit: event => { event.preventDefault(); this.setConfig() }
      }, [
        m('.card-header', m('.row.align-items-center', [
          m('.col', m('h5', 'Конфигурация OSDP')),
          m('.col.text-right', m('button.btn.btn-outline-dark.btn-sm', { type: 'button', onclick: () => this.loadConfig() }, m('i.fa.fa-sync-alt')))
        ])),
        m('.card-body', [

          m('.card-title', m('h5', 'Линия 1')),

          // Boudrate 1
          m('.form-group.row', [
            m('label.col-sm-4.col-form-label', 'Скорость'),
            m('.col-sm-8', [
              m('select.custom-select#baudrate-line1_input', {
                value: this.config_['baudrate-line1'],
                oninput: m.withAttr('value', value => {
                  this.config_['baudrate-line1'] = Number.parseInt(value, 10)
                })
              }, bods.map(bod => {
                return m('option', { value: bod, selected: this.config_['baudrate-line1'] == bod }, bod)
              }))
            ])
          ]),

          // Interval 1
          m('.form-group.row', [
            m('label.col-sm-4.col-form-label', { for: 'interval-line1_input' }, 'Интервал опроса'),
            m('.col-sm-8', [
              m('input.form-control#interval-line1_input', {
                type: 'text',
                value: this.config_['interval-line1'],
                oninput: event => {
                  this.config_['interval-line1'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', 'Введите неотрицательное число')
            ])
          ]),

          // Error 1
          m('.form-group.row', [
            m('label.col-sm-4.col-form-label', { for: 'err-time-line1_input' }, 'Таймаут ответа'),
            m('.col-sm-8', [
              m('input.form-control#err-time-line1_input', {
                type: 'text',
                value: this.config_['err-time-line1'],
                oninput: event => {
                  this.config_['err-time-line1'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', 'Введите число не меньше 10')
            ])
          ]),

          m('.card-title', m('h5', 'Линия 2')),

          // Boudrate 2
          m('.form-group.row', [
            m('label.col-sm-4.col-form-label', 'Скорость'),
            m('.col-sm-8', [
              m('select.custom-select#baudrate-line2_input', {
                value: this.config_['baudrate-line2'],
                oninput: m.withAttr('value', value => {
                  this.config_['baudrate-line2'] = Number.parseInt(value, 10)
                })
              }, bods.map(bod => {
                return m('option', { value: bod, selected: this.config_['baudrate-line2'] == bod }, bod)
              }))
            ])
          ]),

          // Interval 2
          m('.form-group.row', [
            m('label.col-sm-4.col-form-label', { for: 'interval-line2_input' }, 'Интервал опроса'),
            m('.col-sm-8', [
              m('input.form-control#interval-line2_input', {
                type: 'text',
                value: this.config_['interval-line2'],
                oninput: event => {
                  this.config_['interval-line2'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', 'Введите неотрицательное число')
            ])
          ]),

          // Error 2
          m('.form-group.row', [
            m('label.col-sm-4.col-form-label', { for: 'err-time-line2_input' }, 'Таймаут ответа'),
            m('.col-sm-8', [
              m('input.form-control#err-time-line2_input', {
                type: 'text',
                value: this.config_['err-time-line2'],
                oninput: event => {
                  this.config_['err-time-line2'] = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              }),
              m('.invalid-feedback', 'Введите число не меньше 10')
            ])
          ]),

        ]), // card-body
        m('.card-footer', m('button.btn.btn-outline-dark', { type: 'submit', disabled: this.loading_ }, [
          this.loading_ ? m('.spinner-grow.spinner-grow-sm') : 'Установить'
        ]))
      ]) // card
    ])
  }
}
