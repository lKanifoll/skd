'use strict'
import m from 'mithril'
import SideMenu from '../components/side-menu'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import Navigation from '../components/navigation'

let menus = [
  { path: 'list', name: 'Просмотр' },
  // { path: 'search', name: 'Поиск' },
  { path: 'add', name: 'Добавление' }
]

export default class CardsView {
  view() {
    let submenu
    let path
    switch (m.route.param('submenu')) {
      case 'list':
        submenu = m('.container-fluid', m(CardList))
        path = 'list'
        break
      case 'search':
        submenu = m('.container-fluid', m(CardForm))
        path = 'search'
        break
      case 'add':
        submenu = m('.container-fluid', m(CardForm))
        path = 'add'
        break
      default: submenu = m(CardList); path = 'list'
    }

    return m('admin_view', [
      m(Navigation, { path: 'cards' }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: path, base_path: '/cards', menus })),
          m('.col-md-10', [
            m('br'),
            submenu
          ])
        ])
      ]),
      m('br')
    ])
  }
}
