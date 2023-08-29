import m from 'mithril'
import { DateTime } from 'luxon'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import Status from '../status'
import VpnMember from '../../models/vpn-members'

export default class ControllerDateTime {
  constructor() {
    this.members_ = []
    this.syncQueue_ = []
    this.self_ = ''
    this.loadingVpnMembers_ = false

    this.config_ = { timestamp: Date.now() }
    this.zones_ = []
    this.timer_ = null

    this.timeStr_ = ''
    this.dateStr_ = ''

    this.modeTimeSet_ = 'manual'
    this.dtStyle_ = ''
    this.ntpStyle_ = 'display: none'
    this.controllerStyle_ = 'display: none'

    this.validController = null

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

  getVpnMembers() {
    this.loadingVpnMembers_ = true
    VpnMember.loadAll()
      .then(res => {
        if (res.self) {
          const dropInd = res.members.findIndex(item => item.serial_ === res.self)
          if (dropInd >= 0) res.members.splice(dropInd, 1)
        }
        this.members_ = res.members
        this.members_.forEach(controller => { controller.ipv6_ = this.controlSerialToIpv6(controller.serial_) })
        this.members_.sort((a, b) => (a.serial_ < b.serial_ ? -1 : 1))
        this.self_ = res.self
        this.loadingVpnMembers_ = false
        this.setupSyncQueue()
        this.validController = this.members_.findIndex(item => item.ipv6_ === this.config_.ntp_server) >= 0
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.status_.error = `Ошибка при загрузке списка контроллеров: ${err.message}`
        this.loadingVpnMembers_ = false
      })
  }

  setupSyncQueue() {
    this.members_.forEach(member => {
      const idx = this.syncQueue_.findIndex(item => item.serial_ === member.serial_)
      if (idx !== -1) {
        member.queue_index = idx
      } else {
        delete member.queue_index
      }
    })
  }

  controlSerialToIpv6(value) {
    const ipv6 = `0000000000000000000000000000${value.replace(/[^abcdef0-9]/g, '')}`.slice(-28)
    return `fcfc${ipv6.replace(/([abcdef0-9]{4})/g, ':$1')}`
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

        if (config.ntp) {
          if (config.ntp_server.substring(0, 4) === 'fcfc') {
            this.modeTimeSet_ = 'ntp_controller'
          } else {
            this.modeTimeSet_ = 'ntp_server'
          }
        } else {
          this.modeTimeSet_ = 'manual'
        }
        switch (this.modeTimeSet_) {
          case 'manual':
            this.dtStyle_ = ''
            this.ntpStyle_ = 'display: none'
            this.controllerStyle_ = 'display: none'
            break
          case 'ntp_controller':
            this.getVpnMembers()
            this.dtStyle_ = 'display: none'
            this.ntpStyle_ = 'display: none'
            this.controllerStyle_ = ''
            break
          default:
            this.dtStyle_ = 'display: none'
            this.ntpStyle_ = ''
            this.controllerStyle_ = 'display: none'
            break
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

    if (this.modeTimeSet_ === 'manual') {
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
    } else if (this.modeTimeSet_ === 'ntp_controller') {
      if (this.members_.findIndex(item => item.ipv6_ === this.config_.ntp_server) < 0) {
        document.getElementById('controller_ntp_server_select').classList.add('is-invalid')
        return
      }
    } else if (!this.config_.ntp_server) {
      document.getElementById('ntp_server_input').classList.add('is-invalid')
      return
    }

    this.config_.ntp = !(this.modeTimeSet_ === 'manual') && !dt
    dt = dt || DateTime.local()
    this.config_.timestamp = dt.toMillis()
    this.status_.clear()

    this.setSpinner(btnId)
    m.request({
      method: 'POST',
      url: '/api/v1/date_time',
      data: this.config_,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => {
        this.status_.success = 'Настройки даты/времени успешно установлены'
        this.config_.timestamp = dt.toMillis()
        this.clearSpinner(btnId)
        this.setupClock()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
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
    return m('.row', m('.col-11.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', 'Настройки даты и времени'),
        m('.d-flex.align-items-center', [
          m('button.btn.btn-outline-dark.float-right', {
            onclick: () => { this.modeTimeSet_ = 'manual'; this.loadConfig() }
          }, m('i.fa.fa-sync-alt'))
        ]),
      ]),
      m('.dropdown-divider.pb-3'),

      m('#admin_date_time_status'),

      m('form', {
        style: 'max-width: 720px',
        onsubmit: () => { this.setConfig(); return false }
      }, [
        m('.pb-2', [
          // Setup
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'setup_select' }, 'Установка'),
            m('.col-sm-8', [
              m('select.custom-select', {
                value: this.modeTimeSet_,
                oninput: m.withAttr('value', value => {
                  this.modeTimeSet_ = value
                  if (this.modeTimeSet_ === 'manual') {
                    this.dtStyle_ = ''
                    this.ntpStyle_ = 'display: none'
                    this.controllerStyle_ = 'display: none'
                  } else if (this.modeTimeSet_ === 'ntp_controller') {
                    this.getVpnMembers()
                    this.dtStyle_ = 'display: none'
                    this.ntpStyle_ = 'display: none'
                    this.controllerStyle_ = ''
                  } else {
                    this.dtStyle_ = 'display: none'
                    this.ntpStyle_ = ''
                    this.controllerStyle_ = 'display: none'
                  }
                })
              }, [
                m('option', { selected: this.modeTimeSet_ === 'manual', value: 'manual' }, 'Задать дату/время вручную'),
                m('option', { selected: this.modeTimeSet_ === 'ntp_server', value: 'ntp_server' }, 'Задать NTP сервер'),
                m('option', { selected: this.modeTimeSet_ === 'ntp_controller', value: 'ntp_controller' }, 'Задать контроллер из кластера в качестве NTP сервера'),
              ])
            ])
          ]),

          // Time
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'time_input' }, 'Время'),
            m('.col-sm-8', [
              m('input.form-control#time_input', {
                type: 'text',
                disabled: this.modeTimeSet_ !== 'manual',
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
            m('.col-sm-4.col-form-label', { for: 'date_input' }, 'Дата'),
            m('.col-sm-8', [
              m('input.form-control#date_input', {
                type: 'text',
                disabled: this.modeTimeSet_ !== 'manual',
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
            m('.col-sm-4.col-form-label', { for: 'timezone_input' }, 'Часовой пояс'),
            m('.col-sm-8', [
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
            m('.col-sm-4.col-form-label', { for: 'ntp_server_input' }, 'NTP сервер'),
            m('.col-sm-8', [
              m('input.form-control#ntp_server_input', {
                type: 'text',
                value: this.config_.ntp_server,
                oninput: event => {
                  this.config_.ntp_server = event.target.value
                  event.target.classList.remove('is-invalid')
                },
                onchange: event => {
                  if (event.target.value.includes('http')) {
                    const url = new URL(event.target.value)
                    this.config_.ntp_server = url.hostname
                  }
                }
              })
            ])
          ]),

          // Controller as NTP server
          m('.form-group.row', { style: this.controllerStyle_ }, [
            m('.col-sm-4.col-form-label', { for: 'controller_ntp_server_select' }, 'Контроллеры в кластере'),
            m('.col-sm-8', [
              !this.loadingVpnMembers_
                ? [m('select.custom-select#controller_ntp_server_select', {
                  class: this.config_.ntp_server && !this.validController ? 'is-invalid' : '',
                  value: this.config_.ntp_server,
                  disabled: this.members_.length === 0,
                  oninput: event => {
                    event.target.classList.remove('is-invalid')
                    this.config_.ntp_server = event.target.value
                    this.validController = true
                  }
                }, [
                  this.members_.length > 0 ? m('option', {
                    selected: true,
                    disabled: true
                  }, 'Выберете контролер из кластера') : null,
                  this.members_.map(item => m('option', {
                    selected: item.ipv6_ === this.config_.ntp_server,
                    disabled: !item.online_,
                    value: item.ipv6_,
                  }, item.serial_))
                ]),
                !this.validController ? m('.invalid-feedback', this.members_.length > 0 ? 'Выберете контролер из кластера' : 'Нет других контроллеров в кластере') : null]
                : m('.spinner-border.spinner-border-lg')
            ])
          ])
        ]), // body

        m('.dropdown-divider.mt-0.mb-4'),

        m('', [
          m('button.btn.btn-outline-primary.mr-2#set_btn', { type: 'submit' }, 'Установить'),
          m('button.btn.btn-outline-dark#pc_btn', { style: this.dtStyle_, type: 'button', onclick: this.pcSync.bind(this) }, 'Синхронизировать с ПК')
        ])
      ])
    ]))
  }
}
