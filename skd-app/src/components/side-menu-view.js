import m from 'mithril'
import roleManage from '../models/role-manage'
import Navigation from '../components/navigation'
import SideMenu from '../components/side-menu'

export default class SideMenuView {
  constructor(vnode) {
    this.subPath_ = roleManage(vnode.attrs.path)
    this.menus_ = []
    this.basePath_ = ''
  }

  selectMenu() {
    const path = m.route.param('submenu')
    let menu = path ? this.menus_.find(item => item.path === path) : null
    return menu ? menu : this.menus_[0]
  }

  view() {
    const menu = this.selectMenu()

    return m('skd_view', [
      m(Navigation, { path: this.basePath_ }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-2.mb-2', m(SideMenu, { path: menu.path, base_path: '/' + this.basePath_, menus: this.menus_ })),
          m('.col-md-10', [
            m('br'),
            menu.gen_vnode()
          ])
        ])
      ]),
      m('br')
    ])
  }
}
