'use strict'
import m from 'mithril'

export default class SideMenu {
  view(vnode) {
    return [
      m('br'),
      m('ul.nav.flex-column.ping', [
        vnode.attrs.menus.map(menu => {
          if (menu.hidden) { return }
          return m('li.nav-item.border-right', m('a.nav-link', {
            href: `${vnode.attrs.base_path}/${menu.path}`,
            onclick: event => {
              const cnf = document.getElementById('confirm_leave')
              if (cnf && !confirm('Данные могут быть утеряны, вы уверены, что хотите покинуть страницу?')) {
                event.stopPropagation()
                return false
              }
            },
            oncreate: m.route.link,
            class: menu.path === vnode.attrs.path ? 'text-dark shadow-sm' : 'text-black-50'
          }, menu.name))
        })
      ])
    ]
  }
}
