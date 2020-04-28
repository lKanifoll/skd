'use strict'
import m from 'mithril'
import SideMenu from '../components/side-menu'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import CardExport from '../components/card/card-export'
import CardImport from '../components/card/card-import'
import Navigation from '../components/navigation'
import CardsMassEditor from '../components/card/cards-mass-editor'

const menus = [
  { path: 'list', name: 'Поиск' },
  { path: 'add', name: 'Добавление' },
  { path: 'export', name: 'Экспорт' },
  { path: 'import', name: 'Импорт' }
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
      case 'export':
        submenu = m('.container-fluid', m(CardExport))
        path = 'export'
        break
      case 'import':
        submenu = m('.container-fluid', m(CardImport))
        path = 'import'
        break
      case 'editor':
        submenu = m('.container-fluid', m(CardsMassEditor))
        path = 'editor'
        break
      default: submenu = m('.container-fluid', m(CardList)); path = 'list'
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
