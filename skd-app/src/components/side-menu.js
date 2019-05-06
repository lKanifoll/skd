'use strict'
import m from 'mithril'

export default class SideMenu {
  view(vnode) {
    return [
      m('br'),
      m('ul.nav.flex-column', [
        vnode.attrs.menus.map(menu => {
          return m('li.nav-item.border-right', m('a.nav-link', {
            href: `${vnode.attrs.base_path}/${menu.path}`,
            oncreate: m.route.link,
            class: menu.path === vnode.attrs.path ? 'text-dark shadow-sm' : 'text-black-50'
          }, menu.name))
        })
      ])
    ]
  }
}
