'use strict'
import m from 'mithril'

const menus = [
  { path: 'info', name: 'Система' },
  { path: 'directories', name: 'Справочники' },
  { path: 'users', name: 'Пользователи' }
]

export default class AdminMenu {
  view(vnode) {
    return m('ul.nav.flex-column', [
      menus.map(menu => {
        return m('li.nav-item.border.border-dark.bg-dark', m('a.nav-link', {
          href: `/admin/${menu.path}`,
          oncreate: m.route.link,
          class: menu.path === vnode.attrs.path ? 'text-white' : 'text-white-50'
        }, menu.name))
      })
    ])
  }
}
