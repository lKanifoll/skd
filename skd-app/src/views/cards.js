'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'

export default class CardsView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'cards'
  }

  oninit() {
    console.log(this.roleManage_.subMenu)

    this.menus_ = [
      { path: 'list', name: 'Поиск', gen_vnode: () => m('.container-fluid', m(CardList)) },
      { path: 'add', name: 'Добавление', gen_vnode: () => m('.container-fluid', m(CardForm)) },
      { path: 'export', name: 'Экспорт', gen_vnode: () => m('.container-fluid', m(CardExport)) },
      { path: 'import', name: 'Импорт', gen_vnode: () => m('.container-fluid', m(CardImport)) },
      { path: 'editor', name: 'Редактор', hidden: true, gen_vnode: () => m('.container-fluid', m(CardsMassEditor)) }
    ]
  }
}
