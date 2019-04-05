'use strict'
import m from 'mithril'

export default class AdminNetwork {
  constructor() {
    this.config_ = {}
  }

  set error(message) {
    m.render(document.getElementById('admin_network_status'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  oncreate() {
    m.request({ method: 'GET', url: '/api/v1/network' })
      .then(config => {
        this.config_ = config
      })
      .catch(err => {
        this.error = `Не удалось получить сетевые настройки: ${err.message}`
      })
  }

  validateIp() {

  }

  validateMac() {

  }

  view() {
    return m('admin_network', [
      m('#admin_network_status'),
      m('.card', [
        m('.card-header', [ m('span.h5', 'Сеть'), m('button.btn.btn-outline-dark.btn-sm.float-right', m('i.fa.fa-refresh')) ]),
        m('.card-body', [
          m('.form-group.row', [
            m('.col-sm-2.col-form-label', { for: 'dhcp_input' }, 'Установка IP адреса'),
            m('.col-sm-10', [
              m('select.form-control#dhcp_input', {
                value: this.config_.dhcp,
                onchange: m.withAttr('value', value => {
                  this.config_.dhcp = value === 'true'
                })
              },[
                m('option', { selected: this.config_.dhcp, value: true }, 'Динамически'),
                m('option', { selected: !this.config_.dhcp, value: false }, 'Статически')
              ])
            ])
          ]),
          m('.form-group.row', [
            m('.col-sm-2.col-form-label', { for: 'ip_input'}, 'IP адрес'),
            m('.col-sm-10', [
              m('input.form-control#ip_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.address,
                oninput: m.withAttr('value', value => {
                  this.config_.address = value
                })
              })
            ])
          ]),
          m('.form-group.row', [
            m('.col-sm-2.col-form-label', { for: 'netmask_input'}, 'Маска подсети'),
            m('.col-sm-10', [
              m('input.form-control#netmask_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.netmask,
                oninput: m.withAttr('value', value => {
                  this.config_.netmask = value
                })
              }),
            ])
          ]),
          m('.form-group.row', [
            m('.col-sm-2.col-form-label', { for: 'gateway_input' }, 'Шлюз'),
            m('.col-sm-10', [
              m('input.form-control#gateway_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.gateway,
                oninput: m.withAttr('value', value => {
                  this.config_.gateway = value
                })
              })
            ])
          ]),
          m('.form-group.row', [
            m('.col-sm-2.col-form-label', { for: 'mac_input'}, 'MAC адрес'),
            m('.col-sm-10', [
              m('input.form-control#mac_input', {
                type: 'text',
                disabled: this.config_.dhcp,
                value: this.config_.mac_address,
                oninput: m.withAttr('value', value => {
                  this.config_.mac_address = value
                })
              })
            ])
          ]),
        ]),
        m('.card-footer', m('button.btn.btn-outline-dark', 'Установить'))
      ])
    ])
  }
}
