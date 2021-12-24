import m from 'mithril'
import Navigation from '../components/navigation'
import HomePage from '../components/home-page'
import RoleManage from '../models/role-manage'
import Localized from '../models/localiztion'

export default class HomePageView {
  constructor() {
    this.localized_ = new Localized()
    this.basePath_ = 'home-page'
  }

  onDownloadManual() {
    const url = `${window.location.protocol}//${window.location.host}/Manual.pdf`
    window.open(url)
  }

  view() {
    return m('home_page_view', [
      m(Navigation),
      m('.container-fluid.pt-3', [
        m('.row', [
          m('.col-sm-4.col-lg-3.col-xl-auto', [
            m('.card.shadow.mb-4', [
              m('.card-header', m('h5', 'Быстрый доступ')),
              m('.list-group.list-group-flush', [
                new RoleManage().getSubMenu('home-page').map(point => (m('a.list-group-item.list-group-item-action', {
                  href: point.path,
                  oncreate: m.route.link
                }, m(point.icon), m('span', point.name)))),
                m('a.list-group-item.list-group-item-action', {
                  href: '/Manual.pdf',
                  oncreate: m.route.link,
                  onclick: event => { event.preventDefault(); this.onDownloadManual() }
                }, m('i.fas.fa-book-open.mr-2'), this.localized_.submenuManual),
                m('a.list-group-item.list-group-item-action', { href: '/login', oncreate: m.route.link }, m('i.fas.fa-sign-out-alt.mr-2'), this.localized_.submenuExit),
              ])
            ]),
            m('canvas.shadow#qr_canvas.mb-2')
          ]),
          m('.col-sm-8.col-lg-9.col-xl', m(HomePage))
        ])
      ]) // Home page container
    ])
  }
}
