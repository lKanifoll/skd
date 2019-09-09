'use strict'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../util'

export default class SystemOsdp {
  constructor() {
    this.config_ = {}
  }

  oncreate() {
    m.request({
      method: 'GET',
      url: '/api/v1/osdp',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(config => this.config_ = config)
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/osdp' }) }
      })
  }

  view() {
    return m('system_osdp_config', [
      m('.card', [
        m('.card-header', m('.d-flex', [
          m('button.btn.btn-outline-dark.justify-content-right', { type: 'button' }, m('i.fa.fa-refresh')),
          m('h5.justify-content-left', 'Конфигурация OSDP')
        ])),
        m('.card-body', [
          m('form', { onsubmit: event => event.preventDefault() }, [

            // Boudrate 1
            m('form-group.row', [
              m('label.col-sm-2.col-form-label', 'Скорость линии 1'),
              m('.col-sm-10', m('select.custom-select', {
                type: 'text',
                value: this.config['boudrate-line1'],
                oninput: m.withAttr('value', value => {
                  this.config['boudrate-line1'] = Number.parseInt(value, 10)
                })
              }))
            ]), // boudrate 1

            // Boudrate 2

          ])
        ]) // card-body
      ]) // card
    ])
  }
}
