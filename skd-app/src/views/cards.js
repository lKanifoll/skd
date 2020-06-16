'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import CardExport from '../components/card/card-export'
import CardImport from '../components/card/card-import'
import CardsMassEditor from '../components/card/cards-mass-editor'

export default class CardsView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'cards'
  }

  oninit() {
    this.menus_ = [
      { path: 'list', name: 'Поиск', gen_vnode: () => m('.container-fluid', m(CardList)) },
      { path: 'add', name: 'Добавление', gen_vnode: () => m('.container-fluid', m(CardForm)) },
      { path: 'export', name: 'Экспорт', gen_vnode: () => m('.container-fluid', m(CardExport)) },
      { path: 'import', name: 'Импорт', gen_vnode: () => m('.container-fluid', m(CardImport)) },
      { path: 'editor', name: 'Редактор', hidden: true, gen_vnode: () => m('.container-fluid', m(CardsMassEditor)) }
    ]
  }
}
