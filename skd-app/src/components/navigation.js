'use strict'
import m from 'mithril'
import AuthService from '../services/auth'

const adminMenus = [
  { path: 'staff', name: 'Персонал', submenus: [
    { name: 'Поиск', href: '/staff' },
    { name: 'Добавить', href: '/staff/add' }
  ] },
  { path: 'card', name: 'Карты' },
  // { path: 'device', name: 'Устройства', submenus: [
  //   { name: 'Редактировать', href: '/devices' },
  //   { name: 'Поиск', href: '/devices/search' }
  // ] },
  { path: 'access_point', name: 'Точки прохода', submenus: [
    { name: 'Редактировать', href: '/access_points' },
    { name: 'Создать', href: '/access_points/add' }
  ] },
  { path: 'access_profile', name: 'Профили и расписания', submenus: [
    { name: 'Профили', href: '/access_profiles' },
    { name: 'Создать профиль', href: '/access_profiles/create' },
    { name: 'Расписания', href: '/schedules' },
    { name: 'Создать расписание', href: '/schedules/create' }
  ] },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'admin', name: 'Администрирование' },
  { path: 'system', name: 'Системные настройки' },
  { path: 'territories', name: 'Территории' }
]

const managerMenus = [
  { path: 'staff', name: 'Персонал', submenus: [
    { name: 'Поиск', href: '/staff' },
    { name: 'Добавить', href: '/staff/add' }
  ] },
  { path: 'card', name: 'Карты' },
  { path: 'access_profile', name: 'Профили и расписания', submenus: [
    { name: 'Профили', href: '/access_profiles' },
    { name: 'Создать профиль', href: '/access_profiles/create' },
    { name: 'Расписания', href: '/schedules' },
    { name: 'Создать расписание', href: '/schedules/create' }
  ] },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'admin', name: 'Администрирование' },
  { path: 'territories', name: 'Территории' }
]

const userMenus = [
  { path: 'territories', name: 'Территории' },
  { path: 'journal', name: 'Журнал событий' }
]

export default class Navigation {
  view(vnode) {

    let menus = [{ path: 'login', name: 'Авторизация' }]

    if (AuthService.token) {
      switch (AuthService.role) {
        case 'admin': menus = adminMenus; break
        case 'manager': menus = managerMenus; break
        case 'user': menus = userMenus; break
      }
    }

    return m('nav', { class: 'navbar navbar-expand-lg navbar-dark bg-dark' }, [
      m('span', { class: 'navbar-brand' }, 'SKD'),
      m('button', { class: 'navbar-toggler', type: 'button', 'data-toggle': 'collapse', 'data-target':'#navbarContent' }, [
        m('span', { class: 'navbar-toggler-icon' })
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
                'aria-haspopup': 'true',
                'aria-expanded': 'false'
              }, menu.name),
              m('.dropdown-menu', { 'aria-labelledby': `${menu.path}_dropdown` }, menu.submenus.map(sub => {
                return m(`a[href=${sub.href}]`, { class: 'dropdown-item', href: sub.href, oncreate: m.route.link, key: sub.name }, sub.name)
              }))
            ])
          } else {
            return m('li', { class: realClass }, m('a', { id: `path#${idx}`, class: 'nav-link', href: `#!/${menu.path}` }, menu.name))
          }
        })),

        // Logout
        AuthService.token ?
          m('.dropdown', [
            m('button.btn.btn-link.btn-sm.text-white.dropdown-toggle', {
              type: 'button',
              id: 'userMenu',
              'data-toggle': 'dropdown',
            }, AuthService.login),
            m('ul.dropdown-menu.dropdown-menu-right', { 'aria-labelledby': 'userMenu' }, [
              m('li', [
                m('a.dropdown-item', {
                  href: '/login',
                  oncreate: m.route.link,
                  onclick: () => { AuthService.logout() }
                }, 'Выйти')
              ])
            ])
          ])
        : m('')
      )
    ])
  }
}
