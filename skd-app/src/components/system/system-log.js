'use strict'
import m from 'mithril'
import listener from '../../services/sse-listener'
import Status from '../status'

export default class SystemLog {
  constructor() {
    this.status_ = new Status()
    this.logs_ = []
    this.cb_ = message => {
      let color = ''
      if (message.indexOf('INFO') !== -1) {
        color = 'table-primary'
      } else if (message.indexOf('WARNING') !== -1) {
        color = 'table-warning'
      } else if (message.indexOf('ERROR') !== -1) {
        color = 'table-danger'
      }
      this.logs_.unshift({ color, message })
      if (this.logs_.length > 2000) { this.logs_.pop() }
      m.redraw()
    }
  }

  oncreate() {
    m.mount(document.getElementById('system_log_status'), this.status_)
    listener.subscribe('log', this.cb_)
  }

  onremove() {
    listener.unsubscribe('log', this.cb_)
  }

  view() {
    return m('system_log', [
      m('#system_log_status'),
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-3', [
        m('.form-row.my-2', [
          m('.col.col-auto', [
            m('.custom-file', [
              m('input.custom-file-input#export_file', {
                type: 'file',
                onchange: m.withAttr('files', files => {
                  
                })
              }),
              m('label.custom-file-label', { for: 'export_file', 'data-browse': 'Файл экспорта' }, 'Не выбран')
            ])
          ]),
          m('.col-auto', m('button.btn.btn-outline-dark.mr-4', m('i.fa.fa-download'))),
          m('.col-auto', m('button.btn.btn-outline-danger', { onclick: () => this.logs_ = [] }, m('i.fa.fa-trash')))
        ])
      ]),
      m('table.table.table-hover.table-striped', [
        m('tbody', [
          this.logs_.map((log, idx) => m('tr', { class: log.color }, [
            m('th', idx + 1),
            m('td', log.message)
          ]))
        ])
      ])
    ])
  }
}
