import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import AuthService from '../services/auth'
import Status from './status'
import Localized from '../models/localiztion'

export default class Login {
  constructor() {
    this.localized_ = new Localized()
    this.login_ = ''
    this.password_ = ''
    this.status_ = new Status()
    this.redirect_ = '/'
    this.captcha_ = ''
    this.solve_ = ''
    this.token_ = ''
    this.captchaTimer_ = null
  }

  oncreate() {
    AuthService.logout()
    m.mount(document.getElementById('login_status'), this.status_)
    this.redirect_ = m.route.param('redirect') || '/'
    this.loadCaptcha()
  }

  onremove() {
    window.clearTimeout(this.captchaTimer_)
    this.captchaTimer_ = null
  }

  loadCaptcha() {
    AuthService.loadCaptcha()
      .then(data => {
        this.captcha_ = atob(data.captcha)
        this.token_ = data.token
        clearTimeout(this.captchaTimer_)
        this.captchaTimer_ = window.setTimeout(() => this.loadCaptcha(), 50000)
        m.redraw()
      })
      .catch(err => {
        if (err.status === 404) { this.captcha_ = ''; return }
        this.status_.error_ = `${this.localized_.errorLoadCapcha}: ${err.message}`
      })
  }

  validate() {
    let ok = true

    if (!this.login_) {
      document.getElementById('username').classList.add('is-invalid')
      ok = false
    }
    if (this.password_.length < 8) {
      document.getElementById('password').classList.add('is-invalid')
      ok = false
    }

    return ok
  }

  login() {
    if (!this.validate()) { return }

    this.status_.clear()
    const btn = document.getElementById('login_btn')
    btn.setAttribute('disabled', true)
    m.render(btn, m('.spinner-grow'))

    const promise = this.captcha_
      ? AuthService.authenticate(this.login_, this.password_, this.solve_, this.token_)
      : AuthService.authenticate(this.login_, this.password_)

    promise
      .then(() => m.route.set(this.redirect_))
      .catch(err => {
        if (err.status === 401) {
          this.status_.error = this.localized_.incorrectLogin
        } else if (err.status === 406) {
          this.loadCaptcha()
          this.solve_ = ''
          this.status_.error = this.localized_.incorrectCapcha
          m.redraw()
        } else {
          this.status_.error = `${this.localized_.errorAuth}: ${err.status} ${err.message}`
        }
        btn.removeAttribute('disabled')
        m.render(btn, this.localized_.globalButtonSign)
      })
  }

  view() {
    return m('.d-flex.justify-content-center', [
      m('.card.shadow.rounded', { style: 'width: 500px' }, [
        m('.card-header', m('.d-flex..justify-content-center.align-items-center', m('img', { src: '/login-icon.svg', style: { width: '100%', height: 'auto' } }))),
        m('.card-body', [
          m('#login_status'),
          m('form#login_form', { onsubmit: event => { event.preventDefault(); this.login(); return false } }, [
            // Login
            m('.form-group', [
              m('label', { for: 'username' }, this.localized_.globalLabelLoginLabel),
              m('input.form-control#username', {
                type: 'text',
                name: 'username',
                autocomlete: 'name',
                placeholder: this.localized_.globalLabelLoginPlaceholder,
                oninput: event => {
                  this.login_ = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              })
            ]),

            // Password
            m('.form-group', [
              m('label', { for: 'passowrd' }, this.localized_.globalLabelPassLabel),
              m('input.form-control#password', {
                type: 'password',
                name: 'password',
                placeholder: this.localized_.globalLabelPassPlaceholder,
                autocomlete: 'new-password',
                oninput: event => {
                  this.password_ = event.target.value
                  event.target.classList.remove('is-invalid')
                }
              })
            ]),

            this.captcha_
              ? m('.mb-3', [
                m('.d-flex.justify-content-center.mb-3', [
                  m.trust(this.captcha_),
                ]),
                m('label', { for: 'captcha' }, this.localized_.loginCapchaInput),
                m('button.btn.btn-sm.btn-link.text-dark', { type: 'button', onclick: this.loadCaptcha.bind(this) }, m('i.fas.fa-redo')),
                m('input.form-control#captcha', {
                  type: 'text',
                  name: genUuid(),
                  autocomlete: 'disabled',
                  oninput: m.withAttr('value', value => { this.solve_ = value })
                })
              ])
              : null,

            m('button.btn.btn-outline-dark.btn-block#login_btn', { type: 'submit' }, this.localized_.globalButtonSign)
          ])
        ]) // card-body
      ])
    ])
  }
}
