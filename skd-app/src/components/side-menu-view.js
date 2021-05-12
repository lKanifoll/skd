import m from 'mithril'
import Navigation from './navigation'
import SideMenu from './side-menu'

export default class SideMenuView {
  constructor() {
    this.menus_ = []
    this.basePath_ = ''
  }

  selectMenu() {
    const path = m.route.param('submenu')
    if (!this.menus_.length) { m.route.set('/login') }
    const menu = path ? this.menus_.find(item => item.path === path) : null
    return menu || this.menus_[0]
  }

  view() {
    const menu = this.selectMenu()

    return m('skd_view', [
      m(Navigation, { path: this.basePath_ }),
      m('.container-fluid', [
        m('.row', [
          m('.col-md-3.col-xl-2.mb-2', m(SideMenu, { path: menu.path, base_path: `/${this.basePath_}`, menus: this.menus_ })),
          m('.col-md-9.col-xl-10', [
            m('br'),
            menu.gen_vnode()
          ])
        ])
      ]),
      m('br')
    ])
  }
}
