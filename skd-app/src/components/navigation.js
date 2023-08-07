/* eslint-disable no-alert */
import m from 'mithril'
import jquery from 'jquery'
import AuthService from '../services/auth'
import RoleManage from '../models/role-manage'
import ToastsMessages from './common/toasts-messages'
import sse from '../services/sse-listener'
import ComponentAlerts from './alerts'

function checkCanLeave() {
  const cnf = document.getElementById('confirm_leave')
  // eslint-disable-next-line no-restricted-globals
  return !(cnf && !confirm('Данные могут быть утеряны, вы уверены, что хотите покинуть страницу?'))
}

export default class Navigation {
  constructor() {
    this.timer_ = null
    this.loginExpire_ = '0:00'
    this.menus_ = {
      mainMenu: [{ path: 'login', name: 'Авторизация' }],
      subMenu: []
    }

    this.topic = 'alerts'

    this.sseAlertsJurnal = {}
    this.alertsCounter = '10'

    this.sseAlertsHandler = this.sseAlertsHandler.bind(this)
  }

  seeSubscribe() {
    sse.subscribe(this.topic, this.sseAlertsHandler)
    sse.subscribe('notification', this.sseNotificationHandler)
  }

  seeUnsubscribe() {
    sse.unsubscribe(this.topic, this.sseAlertsHandler)
    sse.subscribe('notification', this.sseNotificationHandler)
  }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (this.sseAlertsJurnal[event.uuid]) return
    this.addToJurnalAlertEvent(event.uuid) // Что бы избежать срабатывания одного события дважды
    if (event.type === 'ALERT') this.showAlertAttention(event)
  }

  sseNotificationHandler(event) {
    try {
      event = JSON.parse(event)
      if (event.source_type !== 'VISITOR') { return }
      const attention = document.querySelector('#componentAlertAttention')
      const attentionText = document.querySelector('#componentAlertAttentionPoint')
      if (attention) attention.style.display = 'flex'
      if (attentionText) attentionText.innerHTML = event.reason
    } catch (err) {
      this.status_.error = `Ошибка при обработке нового исключительного события посетителя: ${err.message}`
    }
  }

  showAlertAttention(event) {
    const attention = document.querySelector('#componentAlertAttention')
    const attentionText = document.querySelector('#componentAlertAttentionPoint')
    if (attention) attention.style.display = 'flex'
    if (attentionText) attentionText.innerHTML = event.access_point_name
  }

  addToJurnalAlertEvent(uuid) {
    this.sseAlertsJurnal[uuid] = true
  }

  oninit(vnode) {
    const current_path = vnode.attrs.path
    this.loginExpire_ = AuthService.time_to_expire
    if (AuthService.token) {
      this.menus_.mainMenu = new RoleManage().getMainMenu(AuthService.role).map(point => ({
        path: point.path,
        name: point.name,
        hidden: !!point.hidden,
        // realClass: point.path === current_path ? 'nav-item active' : 'nav-item'
        // eslint-disable-next-line no-nested-ternary
        realClass: current_path ? (current_path.includes(point.path) ? 'nav-item active' : 'nav-item') : 'nav-item',
        icon: point.icon ? point.icon : 'i'
      }))
    }
  }

  oncreate() {
    this.setRoleRules(AuthService?.role)

    this.seeSubscribe()
    this.timer_ = setInterval(() => { this.loginExpire_ = AuthService.time_to_expire; m.redraw() }, 10000)

    jquery('#navbarContent').on('show.bs.collapse', () => {
      const element = document.getElementById('user_dropdown')
      if (element) { element.classList.remove('dropleft') }
    })
    jquery('#navbarContent').on('hidden.bs.collapse', () => {
      const element = document.getElementById('user_dropdown')
      if (element) { element.classList.add('dropleft') }
    })
  }

  onremove() {
    clearInterval(this.timer_)
    this.seeUnsubscribe()
  }

  setRoleRules(role) {
    switch (role) {
      case 'installer':
        this.setInstallerRule()
        break
      case 'manager':
        this.setManagerRule()
        break
      default: this.setDefaultRuleSettings()
    }
  }

  setInstallerRule() {
    this.setDefaultRuleSettings()
    const $showAlertsBtn = document.querySelector('#componentShowAlertBlockValue')
    const $alerts = document.querySelectorAll('.alerts')

    if ($showAlertsBtn) $showAlertsBtn.classList.add('alerts__role-installer')
    $alerts.forEach(element => element.classList.add('alerts__role-installer'))
  }

  setManagerRule() {
    this.setDefaultRuleSettings()
    const $alerts = document.querySelectorAll('.alerts')

    $alerts.forEach(element => element.classList.add('alerts__role-manager'))
  }

  setDefaultRuleSettings() {
    const $showAlertsBtn = document.querySelector('#componentShowAlertBlockValue')
    const $alerts = document.querySelectorAll('.alerts')

    if ($showAlertsBtn) $showAlertsBtn.classList.remove('alerts__role-installer')
    $alerts.forEach(element => element.classList.remove('alerts__role-installer'))
    $alerts.forEach(element => element.classList.remove('alerts__role-manager'))
  }

  componentNavigationAlerts() {
    return m('div', { class: 'navigation-popup' }, m('div', { class: 'navigation-popup__block' }, [
      m('div', {
        class: 'navigation-popup__block-btn',
        onclick: () => {
          const el = document.querySelector('.navigation-popup')
          el.style.display = 'none'
        }
      }, m('i', { class: 'fas fa-times navigation-popup__block-btn-close' })),
      m(ComponentAlerts)
    ]))
  }

  componentAlertAttention() {
    return m('div', {
      id: 'componentAlertAttention',
      class: 'navigation__alerts-attention',
      onclick() {
        this.style.display = 'none'
      }
    }, [
      m('div', { class: 'navigation__alerts-attention__icon' }, m('i', { class: 'navigation__alerts-attention__icon-img fas fa-exclamation-triangle' })),
      m('div', { class: 'navigation__alerts-attention__info' }, [
        m('p', { class: 'navigation__alerts-attention__info-reason' }, m('strong', 'Тревога')),
        m('p', { id: 'componentAlertAttentionPoint', class: 'navigation__alerts-attention__info-point' }, 'Взлом - Тестовая точка доступа'),
        m('i', { class: 'navigation__alerts-attention__info-icon-close fas fa-times' })
      ])
    ])
  }

  componentShowAlertBlock() {
    if (AuthService?.role === 'installer') return ''
    return m('div', {
      id: 'componentShowAlertBlock',
      class: 'navigation__show-alert',
      onclick: (e) => {
        if (e.target.closest('.navigation__alerts-attention')) return
        const el = document.querySelector('.navigation-popup')
        if (el) el.style.display = 'flex'
      }
    }, [
      m('p', { id: 'componentShowAlertBlockValue', class: 'navigation__show-alert-text' }, `Тревоги ${this.alertsCounter}`),
      this.componentAlertAttention()
    ])
  }

  view() {
    return m('nav.navbar.navbar-expand-lg.navbar-dark.bg-dark', [
      m('a.navbar-brand', { href: '/', oncreate: m.route.link }, m('img', { src: '/brand-icon.svg', style: { width: 'auto', height: '40px' } })),
      m('button.navbar-toggler', { type: 'button', 'data-toggle': 'collapse', 'data-target': '#navbarContent' }, [
        m('span.navbar-toggler-icon')
      ]),
      m('div', { class: 'collapse navbar-collapse', id: 'navbarContent' },
        m('ul.navbar-nav.mr-auto', this.menus_.mainMenu.map(menu => {
          if (menu.hidden) { return null }

          return m('li', {
            class: menu.realClass,
            style: menu.path === 'controller' ? 'position:absolute;right:20px;font-size:x-large;line-height: initial;' : ''
          }, m('a.nav-link', {
            href: `/${menu.path}`,
            oncreate: m.route.link,
            onclick: checkCanLeave,
            title: menu.path === 'controller' ? menu.name : ''
          }, menu.path === 'controller' ? m(menu.icon) : [menu.name, m(menu.icon)]))
        })),

        // Logout
        AuthService.token
          ? m('.dropdown.dropleft#user_dropdown', { style: 'margin-right: 40px;' }, [
            m('button.btn.btn-link.btn-sm.text-white.dropdown-toggle', {
              type: 'button',
              id: 'userMenu',
              'data-toggle': 'dropdown',
            }, `${AuthService.login} (${this.loginExpire_})`),
            m('ul.dropdown-menu', { 'aria-labelledby': 'userMenu' }, [
              m('li', [
                m('a.dropdown-item', {
                  onclick: () => {
                    AuthService.extendSession().then(() => { this.loginExpire_ = AuthService.time_to_expire; m.redraw() })
                      .catch(err => {
                        if (err.status === 401) { m.route.set('/login') }
                      })
                  },
                  style: 'cursor: pointer'
                }, 'Продлить сессию'),
                m('a.dropdown-item', {
                  href: '/login',
                  oncreate: m.route.link,
                  onclick: () => { AuthService.logout() }
                }, 'Выйти')
              ]) // li
            ]), // dropdown-menu
            this.componentShowAlertBlock()
          ])
          : null),

      m(ToastsMessages),
      this.componentNavigationAlerts()
    ]) // navbar
  }
}
