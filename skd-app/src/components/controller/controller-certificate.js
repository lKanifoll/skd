import m from 'mithril'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import Localized from '../../models/localiztion'

export default class ControllerCertificate {
  constructor() {
    this.localized_ = new Localized()
    this.status_ = new Status()
    this.loading_ = false
  }

  oncreate() {
    m.mount(document.getElementById('system_certificate_status'), this.status_)
  }

  loadCertificate(type) {
    this.loading_ = true

    let cert
    m.request({
      method: 'GET',
      url: '/api/v1/certificate',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor,
      data: { type }
    })
      .then(info => {
        cert = new Blob([info.certificate_file], { type: 'text/plain' })
        const a = document.createElement('a')
        a.href = URL.createObjectURL(cert)
        a.download = `skd-${type}.crt`
        document.body.append(a)
        a.click()
        window.setImmediate(() => {
          document.body.removeChild(a)
          window.URL.revokeObjectURL(a.url)
        })
        this.loading_ = false
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `${this.localized_.certificateErrorStatusUpload}: ${err.message}`
        this.loading_ = false
      })
  }

  view() {
    return m('.row', m('.col-lg-11.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', this.localized_.certificateSSLTitle)
      ]),

      m('.dropdown-divider.pb-3'),

      m('#system_certificate_status'),

      m('h6', this.localized_.certificateInstructionsTitle),
      m('ul.pb-2', [
        m('li', this.localized_.certificateInstructionsPoint_1),
        m('li', this.localized_.certificateInstructionsPoint_2),
        m('li', this.localized_.certificateInstructionsPoint_3),
        m('li', this.localized_.certificateInstructionsPoint_4),
        m('li', this.localized_.certificateInstructionsPoint_5),
      ]),

      m('.dropdown-divider.mt-0.mb-4'),

      m('', [
        m('.col-6.pl-0.mb-2', [
          m('button.btn.btn-outline-dark.btn-block', {
            disabled: this.loading_,
            onclick: () => { this.loadCertificate('root') }
          }, [
            this.loading_
              ? m('.spinner-grow')
              : this.localized_.certificateRootButton
          ]),
        ]),
        m('.col-6.pl-0.mb-2', [
          m('button.btn.btn-outline-dark.btn-block', {
            disabled: this.loading_,
            onclick: () => { this.loadCertificate('server') }
          }, [
            this.loading_
              ? m('.spinner-grow')
              : this.localized_.certificateServerButton
          ])
        ])
      ])
    ]))
  }
}
