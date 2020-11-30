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
        this.onError(err, 'Ошибка во время получения типа лицензии')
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
        this.onError(err, 'Не удалось установить лицензию')
      })
  }

  componentView() {
    return m('form.card.shadow', { style: 'max-width: 1080px', onsubmit: event => { event.preventDefault(); this.onLicenceUpgrade() } }, [
      m('.card-header', m('.form-row.align-items-center', m('h5', 'Лицензирование'), this.loading_ ? m('.spinner-border.spinner-border-sm.ml-3') : null)),
      m('.card-body', [

        // Licence type
        m('.form-group.row', [
          m('.col-sm-3.col-form-label', { for: 'licence_type' }, 'Тип лицензии'),
          m('.col-sm-9', m('input.form-control', {
            id: 'licence_type',
            type: 'text',
            value: this.licence_,
            readonly: true
          }))
        ]),

        // Licence upload
        m('.form-group.row', [
          m('.col-sm-3.col-form-label', { for: 'licence' }, 'Файл лицензии'),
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
                m('label.custom-file-label', { for: 'licence', 'data-browse': 'Выберите файл лицензии' }, this.file_ ? this.file_.name : '')
              ]),
            ])
          ])
        ]),

        m('button.btn.btn-outline-dark', { type: 'submit', disabled: this.loading_ }, 'Загрузить файл лицензии')
      ]) // card-body
    ]) // card
  }
}
