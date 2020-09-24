'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import roleManage from '../models/role-manage'
import jquery from 'jquery'


const role = {
  admin: [
      { path: 'staff', name: 'Персонал', submenu: [
          { path: 'search', name: 'Поиск', component: 'StaffList'},
          { path: 'export', name: 'Экспорт', component: 'StaffExport'},
          { path: 'import', name: 'Импорт', component: 'StaffImport'},
          { path: 'editor', name: 'Редактор', component: 'StaffMassEditor'}
      ]},
      { path: 'cards', name: 'Карты', submenu: [
        { path: 'list', name: 'Поиск', component: 'CardList'},
        { path: 'add', name: 'Добавление', component: 'CardForm'},
        { path: 'export', name: 'Экспорт', component: 'CardExport'},
        { path: 'import', name: 'Импорт', component: 'CardImport'},
        { path: 'editor', name: 'Редактор', hidden: true, component: 'CardsMassEditor'}
      ]},
      { path: 'journal', name: 'Журнал событий'},
      { path: 'reports', name: 'Отчёты' },
      { path: 'admin', name: 'Администрирование доступа' },
      { path: 'skd', name: 'Настройки СКД' },
      { path: 'controller', name: 'Настройки контроллера'},
  ],
  manager: [
      { path: 'staff', name: 'Персонал', submenu: [
          { path: 'search', name: 'Поиск', component: 'StaffList'},
          { path: 'export', name: 'Экспорт', component: 'StaffExport'},
          { path: 'import', name: 'Импорт', component: 'StaffImport'},
          { path: 'editor', name: 'Редактор', component: 'StaffMassEditor'}
      ]},
      { path: 'cards', name: 'Карты' },
      { path: 'journal', name: 'Журнал событий' },
      { path: 'reports', name: 'Отчёты' },
      { path: 'admin', name: 'Администрирование доступа' },
      { path: 'skd', name: 'Настройки СКД' },
  ],
  operator: [
    { path: 'journal', name: 'Журнал событий' },
  ],
  service: [
    { path: 'journal', name: 'Журнал событий' },
    { path: 'skd', name: 'Настройки СКД' },
    { path: 'controller', name: 'Настройки контроллера'},
  ]
}

const adminMenus = [
  { path: 'staff', name: 'Персонал' },
  { path: 'cards', name: 'Карты' },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'reports', name: 'Отчёты' },
  { path: 'admin', name: 'Администрирование доступа' },
  { path: 'skd', name: 'Настройки СКД' },
  { path: 'controller', name: 'Настройки контроллера'},
]

const managerMenus = [
  { path: 'staff', name: 'Персонал' },
  { path: 'cards', name: 'Карты' },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'reports', name: 'Отчёты' },
  { path: 'admin', name: 'Администрирование доступа' },
  { path: 'skd', name: 'Настройки СКД' },
]

const userMenus = [
  { path: 'journal', name: 'Журнал событий' }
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
    this.menus = {
      mainMenu: [{ path: 'login', name: 'Авторизация' }],
      subMenu: []
    }
  }

  oninit(vnode) { 
    const current_path = vnode.attrs.path
    let i
    this.loginExpire_ = AuthService.time_to_expire
    if (AuthService.token) {
      switch(AuthService.role) {
        case 'admin':
          this.menus.mainMenu = roleManage().getMenus(current_path).map(point => { 
            return {path: point.path, name: point.name, realClass: point.path === current_path ? 'nav-item active' : 'nav-item'}
          })
          i = role.admin.findIndex(point => { return point.path === current_path })
          if (i != -1) this.menus.subMenu = role.admin[i].submenu
          // this.menus.mainMenu = role.admin
          //   return {
          //     mainMenu: {path: point.path, name: point.name, realClass: point.path === vnode.attrs.path ? 'nav-item active' : 'nav-item'},
          //     subMenu: point.subMenu
          //   }
          // })
          break
        case 'manager': this.menus = role.manager.map(point => {
            return {
              mainMenu: {path: point.path, name: point.name},
              subMenu: point.subMenu
            }
          })
          break
        case 'user': break
        // case 'op': break
      }
    }

    console.log(this.menus)
  }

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

    // console.log(this.menus)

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
        m('ul.navbar-nav.mr-auto', this.menus.mainMenu.map(menu => {
          return m('li', {class: menu.realClass}, m('a.nav-link', {
            href: '/'+menu.path,
            oncreate: m.route.link,
            onclick: checkCanLeave()
          }, menu.name))
        })),

        // m('ul', { class: 'navbar-nav mr-auto' }, menus.map((menu, idx) => {
        //   let realClass = 'nav-item'
        //   if (menu.path === vnode.attrs.path) {
        //     realClass = 'nav-item active'
        //   }
        //   if (menu.submenus) {
        //     return m('li', { class: `${realClass} dropdown`, key: idx }, [
        //       m('a.nav-link.dropdown-toggle', {
        //         href: `#`,
        //         id: `${menu.path}Dropdown`,
        //         role: 'button',
        //         'data-toggle': 'dropdown',
        //         'aria-haspopup': true,
        //         'aria-expanded': false
        //       }, menu.name),
        //       m('.dropdown-menu', { 'aria-labelledby': `${menu.path}_dropdown` }, menu.submenus.map(sub => {
        //         return m(`a.dropdown-item`, {
        //           key: sub.name,
        //           href: sub.href,
        //           oncreate: m.route.link
        //         }, sub.name)
        //       }))
        //     ])
        //   } else {
        //     return m('li', { class: realClass }, m(`a.nav-link`, {
        //       href: '/' + menu.path,
        //       oncreate: m.route.link,
        //       onclick: () => checkCanLeave()
        //     }, menu.name))
        //   }
        // })),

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
            ]) // dropdown-menu
          ])
        : m('')
      )
    ]) // navbar
  }
}
