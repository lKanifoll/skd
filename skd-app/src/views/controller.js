'use strict'
import m from 'mithril'
import RoleManage from '../models/role-manage'
import SideMenuView from '../components/side-menu-view'

export default class ControllerConfigView extends SideMenuView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'controller'
  }

  oninit() {
    this.menus_ = new RoleManage().getSubMenu(this.basePath_).map(point => {
      return {path: point.path, name: point.name, hidden: point.hidden ? point.hidden : false,  gen_vnode: () => {
        return Array.isArray(point.component) ? point.component.map(block => m(block)) : m(point.component)
      } }
    })
  }
}
