'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'

export default class AdminDateTime {
  constructor() {
    this.config_ = {}
    this.zones_ = []
    this.timer_ = null

    this.timeStr_ = ''
    this.dateStr_ = ''

    this.manual_ = true
    this.dtStyle_ = ''
    this.ntpStyle_ = 'display: none'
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

  makeValid() {
    document.getElementById('time_input').classList.remove('is-invalid')
    document.getElementById('date_input').classList.remove('is-invalid')
  }

  loadConfig() {
    this.clearPcClock()
    m.request({ method: 'GET', url: '/api/v1/date_time' })
      .then(config => {
        this.config_ = config

        const dt = DateTime.fromMillis(this.config_.timestamp).setZone(this.config_.timezone)
        this.timeStr_ = dt.toFormat('hh:mm:ss')
        this.dateStr_ = dt.toFormat('dd.MM.yyyy')
        this.makeValid()

        this.manual_ = !config.ntp
        if (config.ntp) {
          this.dtStyle_ = 'display: none'
          this.ntpStyle_ = ''
        } else {
          this.dtStyle_ = ''
          this.ntpStyle_ = 'display: none'
        }

        return m.request({ method: 'GET', url: '/api/v1/date_time/timezones' })
      })
      .then(zones => {
        this.zones_ = zones.sort((zone1, zone2) => {
          if (zone1.offset > zone2.offset) { return  1 }
          if (zone1.offset < zone2.offset) { return -1 }
          return 0
        })
      })
      .catch(err => {
        this.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  setConfig() {
    let dt
    if (this.manual_) {
      dt = DateTime.fromFormat(`${this.timeStr_} ${this.dateStr_}`, 'hh:mm:ss dd.MM.yyyy').setZone(this.config_.timezone)

      if (!dt.isValid) {
        document.getElementById('time_input').classList.add('is-invalid')
        document.getElementById('date_input').classList.add('is-invalid')
        return
      }
    } else {
      dt = DateTime.local()
      this.config_.timezone = dt.zoneName
    }

    this.config_.timestamp = dt.toMillis()
    this.clearStatus()
    this.setSpinner()
    m.request({ method: 'POST', url: '/api/v1/date_time', data: this.config_ })
      .then(() => {
        this.success = 'Настройки даты/времени успешно установелны'
        this.clearSpinner()
      })
      .catch(err => {
        this.error = `Не удалось установить настройки даты/времени: ${err.message}`
        this.clearSpinner()
      })
  }

  setSpinner() {
    m.render(document.getElementById('set_btn'), m('.spinner-grow', { role: 'status' }))
  }

  clearSpinner() {
    m.render(document.getElementById('set_btn'), 'Установить')
  }

  setupPcClock() {
    clearInterval(this.timer_)
    const dt = DateTime.local()
    this.config_.timestamp = dt.toMillis()
    this.config_.timezone = dt.zoneName
    this.timeStr_ = dt.toFormat('hh:mm:ss')
    this.dateStr_ = dt.toFormat('dd.MM.yyyy')
    this.makeValid()

    this.timer_ = setInterval(() => {
      const dt = DateTime.local()
      this.config_.timestamp = dt.toMillis()
      this.config_.timezone = dt.zoneName
      this.timeStr_ = dt.toFormat('hh:mm:ss')
      this.dateStr_ = dt.toFormat('dd.MM.yyyy')
      m.redraw()
    }, 100)
  }

  clearPcClock() {
    clearInterval(this.timer_)
    this.timer_ = null
  }

  onremove() {
    this.clearPcClock()
  }

  view() {
    return m('.container', [
      m('#admin_date_time_status'),
      m('.card', { style: 'max-width: 720px' }, [
        m('.card-header', [
          m('span.h5', 'Настройки даты/времени'),
          m('button.btn.btn-outline-dark.btn-sm.float-right', {
            onclick: () => { this.manual_ = true; this.loadConfig() }
          }, m('i.fa.fa-refresh'))
        ]),
        m('.card-body', [

          // Setup
          m('.form-group.row', [
            m('.col-sm-3.col-form-label', { for: 'setup_select' }, 'Установка'),
            m('.col-sm-9', [
              m('select.custom-select', {
                value: this.manual_,
                oninput: m.withAttr('value', value => {
                  this.manual_ = value === 'true'
                  if (this.manual_) {
                    this.dtStyle_ = ''
                    this.ntpStyle_ = 'display: none'
                  } else {
                    this.dtStyle_ = 'display: none'
                    this.ntpStyle_ = ''
                  }
                })
              }, [
                m('option', { selected: this.manual_ === true, value: 'true' }, 'Задать дату/время вручную'),
                m('option', { selected: this.manual_ === false, value: 'false' }, 'Задать NTP сервер')
              ])
            ])
          ]),

          // Time
          m('.form-group.row', { style: this.dtStyle_ }, [
            m('.col-sm-3.col-form-label', { for: 'time_input' }, 'Время'),
            m('.col-sm-9', [
              m('input.form-control#time_input', {
                type: 'text',
                disabled: !this.manual_,
                value: this.timeStr_,
                oninput: m.withAttr('value', value => {
                  this.timeStr_ = value
                  const e = document.getElementById('time_input')
                  if (DateTime.fromFormat(value, 'hh:mm:ss').isValid) {
                    e.classList.remove('is-invalid')
                  } else {
                    e.classList.add('is-invalid')
                  }
                })
              }),
              m('.invalid-feedback', 'Формат ввода: чч:мм:сс')
            ])
          ]),

          // Date
          m('.form-group.row', { style: this.dtStyle_ }, [
            m('.col-sm-3.col-form-label', { for: 'date_input' }, 'Дата'),
            m('.col-sm-9', [
              m('input.form-control#date_input', {
                type: 'text',
                disabled: !this.manual_,
                value: this.dateStr_,
                oninput: m.withAttr('value', value => {
                  this.dateStr_ = value
                  const e = document.getElementById('date_input')
                  if (DateTime.fromFormat(value, 'dd.MM.yyyy').isValid) {
                    e.classList.remove('is-invalid')
                  } else {
                    e.classList.add('is-invalid')
                  }
                })
              }),
              m('.invalid-feedback', 'Формат ввода: дд.мм.гггг')
            ])
          ]),

          // Timezone
          m('.form-group.row', [
            m('.col-sm-3.col-form-label', { for: 'timezone_input'}, 'Часовой пояс'),
            m('.col-sm-9', [
              m('select.custom-select', {
                value: this.config_.timezone,
                oninput: m.withAttr('value', value => {
                  this.config_.timezone = value
                })
              }, [
                this.zones_.map(zone => {
                  return m('option', {
                    key: zone.name,
                    selected: this.config_.timezone === zone.name,
                    value: zone.name
                  }, `${zone.name} (GMT${zone.offset})`)
                })
              ])
            ])
          ]),

          // NTP server
          m('.form-group.row', { style: this.ntpStyle_ }, [
            m('.col-sm-3.col-form-label', { for: 'ntp_server_input' }, 'NTP сервер'),
            m('.col-sm-9', [
              m('input.form-control#ntp_server_input', {
                type: 'text',
                value: this.config_.ntp_server
              })
            ])
          ]),

          // NTP server port
          m('.form-group.row', { style: this.ntpStyle_ }, [
            m('.col-sm-3.col-form-label', { for: 'ntp_server_input' }, 'Порт'),
            m('.col-sm-9', [
              m('input.form-control#ntp_port_input', {
                type: 'text',
                value: '123'
              })
            ])
          ])
        ]), // body

        m('.card-footer', [
          m('button.btn.btn-outline-dark#set_btn', { onclick: () => { this.setConfig() } }, 'Установить')
        ])
      ])
    ])
  }
}
