import m from 'mithril'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import BasicComponent from '../common/basic-component'

export default class ControllerLicence extends BasicComponent {
  constructor(vnode) {
    super(vnode)
    this.componentName_ = 'controller_licence'
    this.componentPath_ = '/controller/licence'

    this.status_ = new Status()
    this.licence_ = 'BASIC'
    this.file_ = null
  }

  oninit() {
    super.oninit()
    this.getLicence()
  }

  oncreate() {
    super.oncreate()
    m.mount(document.getElementById('controller_licence_status'), this.status_)
  }

  getLicence() {
    this.loading_ = true
    m.request({
      method: 'GET',
      url: '/api/v1/licence',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(response => {
        this.licence_ = response.licence
        this.loading_ = false
      })
      .catch(err => {
        this.loading_ = false
        this.onError(err, this.localized_.licenceErrorGetLicence)
      })
  }

  onLicenceUpgrade() {
    if (!this.file_) {
      return
    }

    const data = new FormData()
    data.append('licence', this.file_, 'licence')

    this.loading_ = true
    m.request({
      method: 'POST',
      url: '/api/v1/licence',
      data,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => this.getLicence())
      .catch(err => {
        this.loading_ = false
        this.onError(err, this.localized_.licenceErrorSetLicence)
      })
  }

  componentView() {
    return m('.row', m('.col-11.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', this.localized_.licenceTitle),
        m('.d-flex.align-items-center', [
          this.loading_ ? m('.spinner-border.spinner-border-sm.ml-3') : null
        ]),
      ]),

      m('.dropdown-divider.pb-3'),

      m('form', {
        style: 'max-width: 1080px',
        onsubmit: event => { event.preventDefault(); this.onLicenceUpgrade() }
      }, [
        m('.pb-2', [
          // Licence type
          m('.form-group.row', [
            m('.col-sm-3.col-form-label', { for: 'licence_type' }, this.localized_.licenceTypeLabel),
            m('.col-sm-9', m('input.form-control', {
              id: 'licence_type',
              type: 'text',
              value: this.licence_,
              readonly: true
            }))
          ]),

          // Licence upload
          m('.form-group.row', [
            m('.col-sm-3.col-form-label', { for: 'licence' }, this.localized_.licenceUploadFileLabel),
            m('.col-sm-9', [
              m('.input-group', [
                m('.custom-file', [
                  m('input.custom-file-input', {
                    id: 'licence',
                    type: 'file',
                    disabled: this.loading_,
                    onchange: event => {
                      this.file_ = event.target.files[0]
                    }
                  }),
                  m('label.custom-file-label', { for: 'licence', 'data-browse': this.localized_.licenceUploadFile }, this.file_ ? this.file_.name : '')
                ]),
              ])
            ])
          ]),
        ]), // body

        m('.dropdown-divider.mt-0.mb-4'),

        m('', [
          m('button.btn.btn-outline-primary', { type: 'submit', disabled: this.loading_ }, this.localized_.licenceButtonUploadFile)
        ])
      ]) // form
    ]))
  }
}
