'use strict'
import m from 'mithril'
import { DateTime, IANAZone, Info } from 'luxon'

export default class AdminDateTime {
  constructor() {
    this.config_ = {}
  }

  clearStatus() {
    m.render(document.getElementById('admin_date_time_status'), null)
  }

  set error(message) {
    m.render(document.getElementById('admin_date_time_status'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  oncreate() {
    this.loadConfig()
  }

  loadConfig() {
    m.request({ method: 'GET', url: '/api/v1/date_time' })
      .then(config => this.config_ = config)
      .catch(err => {
        this.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  view() {
    return m('admin_date_time', [
      m('#admin_date_time_status'),
      m('.card', [
        m('.card-header', [
          m('span.h5', 'Настройки даты/времени'),
          m('button.btn.btn-outline-dark.btn-sm.float-right', { onclick: () => {} }, m('i.fa.fa-refresh'))
        ]),
        m('.card-body', [

          // Time
          m('.form-group.row', [
            m('.col-sm-1.col-form-label', { for: 'time_input' }, 'Время'),
            m('.col-sm-10', [
              m('input.form-control#time_input', {
                type: 'text',
                value: this.config_.timestamp ?
                  DateTime.fromMillis(this.config_.timestamp).setZone(this.config_.timezone).toFormat('hh:mm:ss') : '',
                oninput: m.withAttr('value', value => {

                })
              })
            ])
          ]),

          // Date
          m('.form-group.row', [
            m('.col-sm-1.col-form-label', { for: 'date_input' }, 'Дата'),
            m('.col-sm-10', [
              m('input.form-control#date_input', {
                type: 'text',
                value: this.config_.timestamp ?
                  DateTime.fromMillis(this.config_.timestamp).setZone(this.config_.timezone).toFormat('dd.MM.yyyy') : '',
                // oninput
              })
            ])
          ]),

          // Timezone
          m('.form-group.row', [
            m('.col-sm-1.col-form-label', { for: 'timezone_input'}, 'Зона'),
            m('.col-sm-10', [
              m('input.form-control#timezone_input', {
                type: 'text',
                value: this.config_.timezone
              })
            ])
          ])
        ])
      ])
    ])
  }
}
