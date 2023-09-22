/* eslint-disable no-alert */
import m from 'mithril'

export default class SideMenu {
  view(vnode) {
    return [
      m('br'),
      m('ul.nav.flex-column.ping', [
        vnode.attrs.menus.map(menu => {
          if (menu.hidden) { return null }

          return m('li.nav-item.border-right', m('a.nav-link', {
            href: `${vnode.attrs.base_path}/${menu.path}`,
            onclick: event => {
              // Перезагрузка компонента '/skd/access_points' при нажатии на ссылку в меню //
              const current_link = m.route.get() === '/skd/access_points'
              const menu_link = event.target.href.split('#!')[1] === '/skd/access_points'

              if (current_link && menu_link) {
                event.preventDefault()
                m.route.set(m.route.get(), { key: Date.now() })
              }
              // Перезагрузка компонента '/skd/access_points' при нажатии на ссылку в меню //

              const cnf = document.getElementById('confirm_leave')
              // eslint-disable-next-line no-restricted-globals
              if (cnf && !confirm('Данные могут быть утеряны, вы уверены, что хотите покинуть страницу?')) {
                event.stopPropagation()
                return false
              }
              return true
            },
            oncreate: m.route.link,
            // eslint-disable-next-line no-nested-ternary
            class: menu.path === vnode.attrs.path || menu.path === new RegExp('^[a-z-_]*').exec(vnode.attrs.path)[0] ? 'text-dark shadow-sm' : (menu.path === 'schedules' && vnode.attrs.path === 'schedules_create' ? 'text-dark shadow-sm' : 'text-black-50')
            // class: vnode.attrs.path.includes(menu.path) ? 'text-dark shadow-sm' : 'text-black-50'
          }, menu.name))
        })
      ])
    ]
  }
}
