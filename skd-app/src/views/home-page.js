'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import HomePage from '../components/home-page'
import roleManage from '../models/role-manage'

export default class HomePageView {
  constructor(vnode) {
    super(vnode)
    this.basePath_ = 'home-page'
  }
  view() {
    return m('home_page_view', [
      m(Navigation),
      m('.container-fluid.pt-3', [
        m('.row', [
          // m('.col-md-2.mb-2', m(SideMenu, { path: menu.path, base_path: '/' + this.basePath_, menus: this.menus_ })),
          m('.col-md-2.mb-2', [
            m('.card.shadow.mb-4', [
              m('.card-header', m('h5', 'Быстрый доступ')),
              m('.list-group', [
                new roleManage().getSubMenu('home-page').map(point => {
                  return m('a.list-group-item.list-group-item-action', { 
                    href: point.path, oncreate: m.route.link 
                  }, m(point.icon), m('span', point.name))
                }),
                m('a.list-group-item.list-group-item-action', { href: '/Manual.pdf', oncreate: m.route.link, onclick: event => { event.preventDefault(); this.onDownloadManual() } }, m('i.fas.fa-book-open.mr-2'), 'Руководство пользователя'),
                m('a.list-group-item.list-group-item-action', { href: '/login', oncreate: m.route.link }, m('i.fas.fa-sign-out-alt.mr-2'), 'Выход'),
              ])
            ]),
            m('canvas.shadow#qr_canvas.mb-2')
          ]),
          m('.col-md-10', [
            m(HomePage)
          ])
        ])
      ]),

      m('br'),
      m('.container-fluid', m(HomePage)),
      m('br')
    ])
  }
}
