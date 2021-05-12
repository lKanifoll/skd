import m from 'mithril'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import BasicComponent from '../common/basic-component'

export default class ControllerOnvif extends BasicComponent {
  constructor(vnode) {
    super(vnode)
    this.componentName_ = 'controller_onvif'
    this.componentPath_ = '/controller/onvif'

    this.config_ = {}
    this.status_ = new Status()
    this.loading_ = false
  }

  oninit() {
    super.oninit()
    this.loadConfig()
  }

  oncreate() {
    super.oncreate()
    m.mount(document.getElementById('controller_onvif_status'), this.status_)
  }

  loadConfig() {
    this.loading_ = true
    m.request({
      method: 'GET',
      url: '/api/v1/onvif',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(config => {
        this.config_ = config
        this.loading_ = false
      })
      .catch(err => {
        this.loading_ = false
        this.onError(err, 'Ошибка во время загрузки конфигурации')
      })
  }

  saveConfig(config) {
    this.loading_ = true
    m.request({
      method: 'PUT',
      url: '/api/v1/onvif',
      data: config,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => { this.loading_ = false })
      .catch(err => {
        this.loading_ = false
        this.onError(err, 'Не удалось установить конфигурацию')
      })
  }

  onSaveConfig() {
    // Validate
    const config = { ...this.config_ }
    if (config.password) {
      if (!config.login && config.login.length < 3) { return }
      if (config.password.length < 8) { return }
    } else {
      delete config.login
      delete config.password
    }

    this.saveConfig(config)
  }

  componentView() {
    return m('.row', m('.col-lg-11.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', 'Настройки службы ONVIF')
      ]),

      m('.dropdown-divider.pb-3'),

      m('form', {
        style: 'max-width: 720px',
        onsubmit: event => { event.preventDefault(); this.onSaveConfig() }
      }, [
        m('.pb-2', [
          m('h4.pb-2', 'WS-Discovery'),

          // Discoverable or not
          m('.form-group.row.ml-2', [
            m('.col-sm-6.col-form-label', { for: 'discovery_mode' }, 'Отвечать на запросы'),
            m('.col-sm-6', [
              m('select.custom-select', {
                id: 'discovery_mode',
                value: this.config_.DISCOVERY_MODE,
                onchange: m.withAttr('value', value => { this.config_.DISCOVERY_MODE = value })
              }, [
                m('option', { value: 'Discoverable', selected: this.config_.DISCOVERY_MODE === 'Discoverable' }, 'Да'),
                m('option', { value: 'NonDiscoverable', selected: this.config_.DISCOVERY_MODE === 'NonDiscoverable' }, 'Нет')
              ])
            ])
          ]),

          m('h4.py-2', 'Авторизация'),

          // User login
          m('.form-group.row.ml-2', [
            m('.col-sm-6.col-form-label', { for: 'login' }, 'Имя пользователя'),
            m('.col-sm-6', [
              m('input.form-control', {
                id: 'login',
                type: 'text',
                value: this.config_.login,
                oninput: event => {
                  const value = event.target.value
                  this.config_.login = value
                  if (value.length < 3) {
                    event.target.classList.add('is-invalid')
                  } else {
                    event.target.classList.remove('is-invalid')
                  }
                }
              }),
              m('.invalid-feedback', 'Имя пользователя должно быть не менее 3-х символов в длину')
            ])
          ]),

          // User password
          m('.form-group.row.ml-2', [
            m('.col-sm-6.col-form-label', { for: 'discovery_mode' }, 'Пароль'),
            m('.col-sm-6', [
              m('input.form-control', {
                type: 'password',
                oninput: event => {
                  const value = event.target.value
                  this.config_.password = value
                  if (value && value.length < 8) {
                    event.target.classList.add('is-invalid')
                  } else {
                    event.target.classList.remove('is-invalid')
                  }
                }
              }),
              m('.invalid-feedback', 'Пароль должен быть не менее 8-и символов в длину')
            ])
          ]),
        ]), // body

        m('.dropdown-divider.mt-0.mb-4'),

        m('', [
          m('button.btn.btn-outline-primary', { type: 'submit', disabled: this.loading_ }, [
            this.loading_ ? m('.spinner-grow.spinner-grow-sm') : 'Установить'
          ])
        ])
      ])
    ]))
  } // View
}
