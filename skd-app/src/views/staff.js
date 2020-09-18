'use strict'
import m from 'mithril'
import SideMenuView from '../components/side-menu-view'
import StaffList from '../components/staff/staff-list'
import StaffExport from '../components/staff/staff-export'
import StaffImport from '../components/staff/staff-import'
import StaffMassEditor from '../components/staff/staff-mass-editor'

export default class StaffView extends SideMenuView{
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'staff'
  }

  oninit() {
    this.menus_ = [
      { path: 'search', name: 'Поиск', gen_vnode: () => m('.container-fluid', m(StaffList)) },
      { path: 'export', name: 'Экспорт', gen_vnode: () => m('.container-fluid', m(StaffExport)) },
      { path: 'import', name: 'Импорт', gen_vnode: () => m('.container-fluid', m(StaffImport)) },
      { path: 'editor', name: 'Редактор', hidden: true, gen_vnode: () => m('.container-fluid', m(StaffMassEditor)) },
      { path: 'editor__', name: 'Редактор', hidden: true, gen_vnode: () => m('.container-fluid', m(StaffMassEditor)) }
    ]
  }
}
