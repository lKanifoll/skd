'use strict'
import m from 'mithril'

const menus = [
  { path: 'info', name: 'Система' },
  { path: 'directories', name: 'Справочники' },
  { path: 'users', name: 'Пользователи' },
  { path: 'staff_fields', name: 'Поля персонала' },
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
            class: menu.path === vnode.attrs.path ? 'text-dark' : 'text-black-50'
          }, menu.name))
        })
      ])
    ]
  }
}
