'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import jquery from 'jquery'

const adminMenus = [
  { path: 'staff', name: 'Персонал' },
  { path: 'cards', name: 'Карты' },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'reports', name: 'Отчёты' },
  { path: 'admin', name: 'Администрирование доступа' },
  { path: 'skd', name: 'Настройки СКД' },
  { path: 'controller', name: 'Настройки контроллера'},
  // { path: 'territories', name: 'Территории' }
]

const managerMenus = [
  { path: 'staff', name: 'Персонал' },
  { path: 'cards', name: 'Карты' },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'reports', name: 'Отчёты' },
  { path: 'admin', name: 'Администрирование доступа' },
  { path: 'skd', name: 'Настройки СКД' },
  // { path: 'territories', name: 'Территории' }
]

const userMenus = [
  { path: 'journal', name: 'Журнал событий' }
  // { path: 'territories', name: 'Территории' },
]

function checkCanLeave() {
  const cnf = document.getElementById('confirm_leave')
  if (cnf && !confirm('Данные могут быть утеряны, вы уверены, что хотите покинуть страницу?')) {
    return false
  }
}

export default class Navigation {
  constructor() {
    this.timer_ = null
    this.loginExpire_ = '0:00'
  }

  oninit() { this.loginExpire_ = AuthService.time_to_expire }

  oncreate() {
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
  }

  view(vnode) {

    let menus = [{ path: 'login', name: 'Авторизация' }]

    if (AuthService.token) {
      switch (AuthService.role) {
        case 'admin': menus = adminMenus; break
        case 'manager': menus = managerMenus; break
        case 'user': menus = userMenus; break
      }
    }

    return m('nav.navbar.navbar-expand-lg.navbar-dark.bg-dark', [
      m('a.navbar-brand', { href: '/', oncreate: m.route.link }, m('img', { src: '/brand-icon.svg', style: { width: 'auto', height: '40px' } })),
      m('button.navbar-toggler', { type: 'button', 'data-toggle': 'collapse', 'data-target':'#navbarContent' }, [
        m('span.navbar-toggler-icon')
      ]),
      m('div', { class: 'collapse navbar-collapse', id: 'navbarContent'},
        m('ul', { class: 'navbar-nav mr-auto' }, menus.map((menu, idx) => {
          let realClass = 'nav-item'
          if (menu.path === vnode.attrs.path) {
            realClass = 'nav-item active'
          }
          if (menu.submenus) {
            return m('li', { class: `${realClass} dropdown`, key: idx }, [
              m('a.nav-link.dropdown-toggle', {
                href: `#`,
                id: `${menu.path}Dropdown`,
                role: 'button',
                'data-toggle': 'dropdown',
                'aria-haspopup': true,
                'aria-expanded': false
              }, menu.name),
              m('.dropdown-menu', { 'aria-labelledby': `${menu.path}_dropdown` }, menu.submenus.map(sub => {
                return m(`a.dropdown-item`, {
                  key: sub.name,
                  href: sub.href,
                  oncreate: m.route.link
                }, sub.name)
              }))
            ])
          } else {
            return m('li', { class: realClass }, m(`a.nav-link`, {
              href: '/' + menu.path,
              oncreate: m.route.link,
              onclick: () => checkCanLeave()
            }, menu.name))
          }
        })),

        // Logout
        AuthService.token ?
          m('.dropdown.dropleft#user_dropdown', [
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
                  },
                  style: 'cursor: pointer'
                }, 'Продлить сессию'),
                m('a.dropdown-item', {
                  href: '/login',
                  oncreate: m.route.link,
                  onclick: () => { AuthService.logout() }
                }, 'Выйти')
              ]) // li
            ]) // dropdown-menu
          ])
        : m('')
      )
    ]) // navbar
  }
}
