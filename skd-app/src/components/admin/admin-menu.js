'use strict'
import m from 'mithril'

const menus = [
  { path: 'info', name: 'О системе' },
  { path: 'directories', name: 'Справочники' },
  { path: 'staff_properties', name: 'Поля персонала' },
  { path: 'network', name: 'Сеть' },
  { path: 'date_time', name: 'Дата/Время' },
  { path: 'auth_users', name: 'Пользователи' },
]

export default class AdminMenu {
  view(vnode) {
    return [
      m('br'),
      m('ul.nav.flex-column', [
        menus.map(menu => {
          return m('li.nav-item.border.border-light.bg-light', m('a.nav-link', {
            href: `/admin/${menu.path}`,
            oncreate: m.route.link,
            class: menu.path === vnode.attrs.path ? 'text-dark shadow-sm' : 'text-black-50'
          }, menu.name))
        })
      ])
    ]
  }
}
