import m from 'mithril'
import Status from '../status'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import Localized from '../../models/localiztion'

export default class ControllerNetwork {
  constructor() {
    this.localized_ = new Localized()
    this.config_ = {}
    this.status_ = new Status()
  }

  oncreate() {
    m.mount(document.getElementById('admin_network_status'), this.status_)
    this.loadConfig()
  }

  loadConfig() {
    this.status_.clear()

    m.request({
      method: 'GET',
      url: '/api/v1/network',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(config => {
        this.config_ = config
        const fields = ['ip_input', 'netmask_input', 'gateway_input', 'dns1_input', 'dns2_input']
        fields.forEach(id => {
          document.getElementById(id).classList.remove('is-invalid')
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `${this.localized_.networkErrorNetSetting}: ${err.message}`
      })
  }

  validateIp(ip) {
    return ip.match(/^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/) !== null
  }

  validateNetmask(ip) {
    return ip.match(/^(((255\.){3}(255|254|252|248|240|224|192|128|0+))|((255\.){2}(255|254|252|248|240|224|192|128|0+)\.0)|((255\.)(255|254|252|248|240|224|192|128|0+)(\.0+){2})|((255|254|252|248|240|224|192|128|0+)(\.0+){3}))$/) !== null
  }

  setSpinner() {
    m.render(document.getElementById('set_btn'), m('.spinner-grow', { role: 'status' }))
  }

  clearSpinner() {
    m.render(document.getElementById('set_btn'), this.localized_.networkButtonApply)
  }

  validate() {
    let valid = true
    if (!this.config_.address || !this.validateIp(this.config_.address)) {
      document.getElementById('ip_input').classList.add('is-invalid')
      valid = false
    }

    if (!this.config_.netmask || !this.validateNetmask(this.config_.netmask)) {
      document.getElementById('netmask_input').classList.add('is-invalid')
      valid = false
    }

    if (this.config_.gateway && !this.validateIp(this.config_.gateway)) {
      document.getElementById('gateway_input').classList.add('is-invalid')
      valid = false
    }

    if (this.config_.dns1 && !this.validateIp(this.config_.dns1)) {
      document.getElementById('dns1_input').classList.add('is-invalid')
      valid = false
    }

    if (this.config_.dns2 && !this.validateIp(this.config_.dns2)) {
      document.getElementById('dns2_input').classList.add('is-invalid')
      valid = false
    }

    return valid
  }

  setConfig() {
    this.status_.clear()

    if (this.config_.dhcp) {
      this.setSpinner()
      m.request({
        method: 'POST',
        url: '/api/v1/network',
        data: { dhcp: true },
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => { this.status_.success = this.localized_.networkSettingSucces; this.clearSpinner() })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login'); return }
          this.status_.error = `${this.localized_.statusError}: ${err.message}`; this.clearSpinner()
        })
      return
    }

    if (this.validate()) {
      this.setSpinner()
      if (!this.config_.gateway) { delete this.config_.gateway }
      m.request({
        method: 'POST',
        url: '/api/v1/network',
        data: this.config_,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          this.status_.success = this.localized_.networkSettingSucces; this.clearSpinner()
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login'); return }
          this.status_.error = `${this.localized_.statusError}: ${err.message}`; this.clearSpinner()
        })
    }
  }

  view() {
    return m('.row', m('.col-11.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', this.localized_.networkTitle),
        // m('span.h5', 'Сетевые настройки'),
        m('.d-flex.align-items-center', [
          m('button.btn.btn-outline-dark.float-right', {
            type: 'button',
            onclick: () => this.loadConfig()
          }, m('i.fa.fa-sync-alt'))
        ])
      ]),

      m('.dropdown-divider.pb-3'),

      m('#admin_network_status'),

      m('form', {
        style: 'max-width: 720px',
        onsubmit: () => { this.setConfig(); return false }
      }, [
        m('.pb-2', [
          // Link local warning
          this.config_.dhcp && this.config_.address.indexOf('169.254') === 0
            ? m('.alert.alert-warning.alert-dismissible.fade.show[role=alert]', [
              this.localized_.networkAlertWarning,
              m('button.close', { type: 'button', 'data-dismiss': 'alert' }, m('i.fa.fa-times'))
            ])
            : null,

          // DHCP
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'dhcp_input' }, this.localized_.networkDhcpLabel),
            m('.col-sm-8', [
              m('select.form-control#dhcp_input', {
                value: this.config_.dhcp,
                onchange: m.withAttr('value', value => {
                  this.config_.dhcp = value === 'true'
                })
              }, [
                m('option', { selected: this.config_.dhcp, value: true }, this.localized_.networkOptionDhcpDinamyc),
                m('option', { selected: !this.config_.dhcp, value: false }, this.localized_.networkOptionDhcpStatic)
              ])
            ])
          ]),

          // IP address
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'ip_input' }, this.localized_.networkIpAdressLabel),
            m('.col-sm-8', [
              m('input.form-control#ip_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.address,
                oninput: event => {
                  this.config_.address = event.target.value
                  if (this.validateIp(event.target.value)) {
                    event.target.classList.remove('is-invalid')
                  }
                }
              })
            ])
          ]),

          // Netmask
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'netmask_input' }, this.localized_.networkNetMaskLabel),
            m('.col-sm-8', [
              m('input.form-control#netmask_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.netmask,
                oninput: event => {
                  this.config_.netmask = event.target.value
                  if (this.validateNetmask(event.target.value)) {
                    event.target.classList.remove('is-invalid')
                  }
                }
              }),
            ])
          ]),

          // Default gateway
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'gateway_input' }, this.localized_.networkGatewayLabel),
            m('.col-sm-8', [
              m('input.form-control#gateway_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.gateway,
                oninput: event => {
                  this.config_.gateway = event.target.value
                  if (this.config_.gateway !== '') {
                    if (this.validateIp(event.target.value)) {
                      event.target.classList.remove('is-invalid')
                    }
                  } else {
                    delete this.config_.gateway
                  }
                }
              })
            ])
          ]),

          // MAC address
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'mac_input' }, this.localized_.networkMacLabel),
            m('.col-sm-8', [
              m('input.form-control#mac_input', {
                type: 'text',
                readonly: true,
                value: this.config_.mac_address,
              })
            ])
          ]),

          // DNS server 1
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'dns1_input' }, this.localized_.networkDnsServerLabel_one),
            m('.col-sm-8', [
              m('input.form-control#dns1_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.dns1,
                oninput: event => {
                  this.config_.dns1 = event.target.value
                  if (this.config_.dns1 !== '') {
                    if (this.validateIp(event.target.value)) {
                      event.target.classList.remove('is-invalid')
                    }
                  } else {
                    delete this.config_.dns1
                  }
                }
              })
            ])
          ]),

          // DNS server 2
          m('.form-group.row', [
            m('.col-sm-4.col-form-label', { for: 'dns2_input' }, this.localized_.networkDnsServerLabel_two),
            m('.col-sm-8', [
              m('input.form-control#dns2_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.dns2,
                oninput: event => {
                  this.config_.dns2 = event.target.value
                  if (this.config_.dns2 !== '') {
                    if (this.validateIp(event.target.value)) {
                      event.target.classList.remove('is-invalid')
                    }
                  } else {
                    delete this.config_.dns2
                  }
                }
              })
            ])
          ]),
        ]),

        m('.dropdown-divider.mt-0.mb-4'),

        m('', m('button.btn.btn-outline-primary#set_btn', { type: 'submit' }, this.localized_.networkButtonApply))
      ])
    ]))
  }
}
