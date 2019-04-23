'use strict'
import m from 'mithril'
import AuthService from '../services/auth'

const adminMenus = [
  { path: 'card', name: 'Карты' },
  { path: 'staff', name: 'Персонал', submenus: [
    { name: 'Поиск', href: '/staff' },
    { name: 'Добавить', href: '/staff/add' }
  ] },
  { path: 'device', name: 'Устройства', submenus: [
    { name: 'Редактировать', href: '/devices' },
    { name: 'Поиск', href: '/devices/search' }
  ] },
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
  { path: 'territories', name: 'Территории' },
  { path: 'journal', name: 'Журнал событий' },
  { path: 'admin', name: 'Администрирование' }
]

const userMenus = adminMenus

export default class Navigation {
  view(vnode) {

    let menus = [{ path: 'login', name: 'Авторизация' }]

    if (AuthService.getAuthInfo().login) {
      if (AuthService.getAuthInfo().role !== 'admin') {
        menus = userMenus
      } else { menus = adminMenus }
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
              m('a', {
                class: 'nav-link dropdown-toggle',
                href: `#`,
                id: `${menu.path}Dropdown`,
                role: 'button',
                'data-toggle': 'dropdown',
                'aria-haspopup': 'true',
                'aria-expanded': 'false'
              }, menu.name),
              m('div', { class: 'dropdown-menu', 'aria-labelledby': `${menu.path}Dropdown` }, menu.submenus.map(sub => {
                return m(`a[href=${sub.href}]`, { class: 'dropdown-item', href: sub.href, oncreate: m.route.link }, sub.name)
              }))
            ])
          } else {
            return m('li', { class: realClass }, m('a', { id: `path#${idx}`, class: 'nav-link', href: `#!/${menu.path}` }, menu.name))
          }
        })),

        // Logout
        AuthService.token ?
          m('button.btn.btn-link.btn-sm.text-white', {
            onclick: () => { AuthService.logout(); m.route.set('/login') }
          }, 'Выйти')
        : m('')
      )
    ])
  }
}
