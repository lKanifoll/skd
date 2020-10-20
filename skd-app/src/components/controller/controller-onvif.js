import m from 'mithril'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../util'

export default class ControllerOnvif {
  constructor() {
    this.config_ = {}
    this.status_ = new Status()
    this.loading_ = false
  }

  oninit() {
    this.loadConfig()
  }

  oncreate() {
    m.mount(document.getElementById('controller_onvif_status'), this.status_)
  }

  loadConfig() {
    this.loading_ = true
    m.request({
      method: 'GET',
      url: '/api/v1/onvif',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(config => {
      this.config_ = config
      this.loading_ = false
    })
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/onvif' }) }
      this.status_.error = `Ошибка во время загрузки конфигурации: ${err.message}`
      this.loading_ = false
    })
  }

  saveConfig(config) {
    this.loading_ = true
    m.request({
      method: 'PUT',
      url: '/api/v1/onvif',
      data: config,
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
    .then(() => this.loading_ = false)
    .catch(err => {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/controller/onvif' }) }
      this.status_.error = `Не удалось установить конфигурацию: ${err.message}`
      this.loading_ = false
    })
  }

  onSaveConfig() {
    // Validate
    let config = { ...this.config_ }
    if (config.password) {
      if (!config.login && config.login.length < 3) { return }
      if (config.password.length < 8) { return }
    } else {
      delete config.login
      delete config.password
    }

    this.saveConfig(config)
  }

  view() {
    return m('controller_onvif', [
      m('#controller_onvif_status'),
      m('form.card.shadow', { style: 'max-width: 720px', onsubmit: event => { event.preventDefault(); this.onSaveConfig() } }, [
        m('.card-header', m('h5', 'Настройки службы ONVIF')),
        m('.card-body', [

          // Discoverable or not
          m('.form-group.row', [
            m('.col-sm-6.col-form-label', { for: 'discovery_mode' }, 'Отвечать на запросы WS-Discovery'),
            m('.col-sm-6', [
              m('select.custom-select', {
                id: 'discovery_mode',
                value: this.config_.DISCOVERY_MODE,
                onchange: m.withAttr('value', value => this.config_.DISCOVERY_MODE = value)
              }, [
                m('option', { value: 'Discoverable', selected: this.config_.DISCOVERY_MODE === 'Discoverable' }, 'Да'),
                m('option', { value: 'NonDiscoverable', selected: this.config_.DISCOVERY_MODE === 'NonDiscoverable' }, 'Нет')
              ])
            ])
          ]),

          m('.card-title.mt-3.mb-1', m('h6', 'Авторизация')),

          // User login
          m('.form-group.row', [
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
          m('.form-group.row', [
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

          m('button.btn.btn-outline-dark', { type: 'submit', disabled: this.loading_ }, [
            this.loading_ ? m('.spinner-grow.spinner-grow-sm') : 'Установить'
          ])

        ]) // card-body
      ]) // card

    ])
  } // View
}
