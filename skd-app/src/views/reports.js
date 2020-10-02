'use strict'
import m from 'mithril'
import roleManage from '../models/role-manage'
import SideMenuView from '../components/side-menu-view'

export default class ReportsView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'reports'
  }

  oninit() {
    this.menus_ = new roleManage().getSubMenu(this.basePath_).map(point => {
      return {path: point.path, name: point.name, hidden: point.hidden ? point.hidden : false,  gen_vnode: () => {
        return Array.isArray(point.component) ? point.component.map(block => m(block)) : m(point.component)
      } }
    })
  }
}
