import m from 'mithril'
import { DateTime } from 'luxon'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import Status from '../status'

export default class ControllerDateTime {
  constructor() {
    this.config_ = { timestamp: Date.now() }
    this.zones_ = []
    this.timer_ = null

    this.timeStr_ = ''
    this.dateStr_ = ''

    this.manual_ = true
    this.dtStyle_ = ''
    this.ntpStyle_ = 'display: none'

    this.timeDiff_ = 0
    this.status_ = new Status()
  }

  oncreate() {
    m.mount(document.getElementById('admin_date_time_status'), this.status_)
    this.setupClock()
    this.loadConfig()
  }

  onremove() {
    this.clearClock()
  }

  makeValid() {
    document.getElementById('time_input').classList.remove('is-invalid')
    document.getElementById('date_input').classList.remove('is-invalid')
  }

  loadConfig() {
    this.status_.clear()
    m.request({
      method: 'GET',
      url: '/api/v1/date_time',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(config => {
        this.clearClock()
        this.config_ = config

        const dt = DateTime.fromMillis(this.config_.timestamp, { zone: this.config_.timezone })
        this.timeStr_ = dt.toFormat('HH:mm:ss')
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

        this.setupClock()

        return m.request({
          method: 'GET',
          url: '/api/v1/date_time/timezones',
          headers: { Authorization: `Bearer ${AuthService.token}` },
          extract: Util.extractor
        })
      })
      .then(zones => {
        this.zones_ = zones.sort((zone1, zone2) => {
          if (zone1.offset > zone2.offset) { return 1 }
          if (zone1.offset < zone2.offset) { return -1 }
          return 0
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  pcSync() {
    const dt = DateTime.local()
    this.config_.timezone = dt.zoneName
    this.setConfig(dt)
  }

  setConfig(dt) {
    const btnId = dt ? 'pc_btn' : 'set_btn'

    if (this.manual_) {
      if (!dt) {
        dt = DateTime.fromFormat(`${this.timeStr_} ${this.dateStr_}`, 'HH:mm:ss dd.MM.yyyy', { zone: this.config_.timezone }).setZone()
      }

      let ok = true
      if (!DateTime.fromFormat(this.timeStr_, 'HH:mm:ss').isValid) {
        document.getElementById('time_input').classList.add('is-invalid')
        ok = false
      }

      if (!DateTime.fromFormat(this.dateStr_, 'dd.MM.yyyy').isValid) {
        document.getElementById('date_input').classList.add('is-invalid')
        ok = false
      }

      if (!ok) { return }
    } else if (!this.config_.ntp_server) {
      document.getElementById('ntp_server_input').classList.add('is-invalid')
      return
    }

    this.config_.ntp = !this.manual_ && !dt
    dt = dt || DateTime.local()
    console.log('=+===============+=')
    console.log(this.config_.timestamp)
    this.config_.timestamp = dt.toMillis()
    console.log(`${dt.toMillis()} === ${this.config_.timestamp}`)
    console.log(this.config_)
    console.log('=+===============+=')
    this.status_.clear()

    this.setSpinner(btnId)
    m.request({
      method: 'POST',
      url: '/api/v1/date_time',
      data: (() => { console.log(this.config_); return this.config_ })(),
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.status_.success = 'Настройки даты/времени успешно установлены'
        this.timeStr_ = dt.toFormat('HH:mm:ss')
        this.config_.timestamp = dt.toMillis()
        console.log('===================')
        console.log(this.config_)
        console.log('-------------------')
        this.clearSpinner(btnId)
        this.setupClock()
        console.log('===================')
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        console.log(`+--${this.config_}--+`)
        this.status_.error = `Не удалось установить настройки даты/времени: ${err.message}`
        this.clearSpinner(btnId)
      })
  }

  setSpinner(btnId) {
    m.render(document.getElementById(btnId), m('.spinner-grow.spenner-grow-sm', { role: 'status' }))
  }

  clearSpinner(btnId) {
    const name = btnId === 'set_btn' ? 'Установить' : 'Синхронизировать с ПК'
    m.render(document.getElementById(btnId), name)
  }

  setupClock() {
    clearInterval(this.timer_)
    const diff = DateTime.local().toMillis() - this.config_.timestamp
    console.log(this.config_)

    this.timer_ = setInterval(() => {
      this.config_.timestamp = DateTime.local().toMillis() - diff
      const dt = DateTime.fromMillis(this.config_.timestamp, { zone: this.config_.timezone })
      this.timeStr_ = dt.toFormat('HH:mm:ss')
      this.dateStr_ = dt.toFormat('dd.MM.yyyy')
      m.redraw()
    }, 100)
  }

  clearClock() {
    clearInterval(this.timer_)
    this.timer_ = null
  }

  view() {
    return m('.container', [
      m('#admin_date_time_status'),
      m('.card.shadow', { style: 'max-width: 720px' }, [
        m('.card-header', [
          m('span.h5', 'Настройки даты/времени (4)'),
          m('button.btn.btn-outline-dark.btn-sm.float-right', {
            onclick: () => { this.manual_ = true; this.loadConfig() }
          }, m('i.fa.fa-sync-alt'))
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
          m('.form-group.row', [
            m('.col-sm-3.col-form-label', { for: 'time_input' }, 'Время'),
            m('.col-sm-9', [
              m('input.form-control#time_input', {
                type: 'text',
                disabled: !this.manual_,
                value: this.timeStr_,
                oninput: event => {
                  this.clearClock()
                  this.timeStr_ = event.target.value
                  if (DateTime.fromFormat(this.timeStr_, 'HH:mm:ss').isValid) {
                    event.target.classList.remove('is-invalid')
                  } else {
                    event.target.classList.add('is-invalid')
                  }
                },
                onfocus: () => this.clearClock()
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
                oninput: event => {
                  this.clearClock()
                  this.dateStr_ = event.target.value
                  if (DateTime.fromFormat(event.target.value, 'dd.MM.yyyy').isValid) {
                    event.target.classList.remove('is-invalid')
                  } else {
                    event.target.classList.add('is-invalid')
                  }
                }
              }),
              m('.invalid-feedback', 'Формат ввода: дд.мм.гггг')
            ])
          ]),

          // Timezone
          m('.form-group.row', [
            m('.col-sm-3.col-form-label', { for: 'timezone_input' }, 'Часовой пояс'),
            m('.col-sm-9', [
              m('select.custom-select', {
                value: this.config_.timezone,
                oninput: m.withAttr('value', value => {
                  this.config_.timezone = value
                })
              }, [
                this.zones_.map(zone => m('option', {
                  key: zone.name,
                  selected: this.config_.timezone === zone.name,
                  value: zone.name
                }, `${zone.name} (${zone.offset_string})`))
              ])
            ])
          ]),

          // NTP server
          m('.form-group.row', { style: this.ntpStyle_ }, [
            m('.col-sm-3.col-form-label', { for: 'ntp_server_input' }, 'NTP сервер'),
            m('.col-sm-9', [
              m('input.form-control#ntp_server_input', {
                type: 'text',
                value: this.config_.ntp_server,
                oninput: event => {
                  this.config_.ntp_server = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              })
            ])
          ])
        ]), // body

        m('.card-footer', [
          m('button.btn.btn-outline-dark.mr-2#set_btn', { onclick: () => { this.setConfig() } }, 'Установить'),
          m('button.btn.btn-outline-dark#pc_btn', { style: this.dtStyle_, onclick: this.pcSync.bind(this) }, 'Синхронизировать с ПК')
        ])
      ])
    ])
  }
}
