'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import HomePage from '../components/home-page'

export default class HomePageView {
  view() {
    return m('home_page_view', [
      m(Navigation),
      m('br'),
      m('.container-fluid', m(HomePage)),
      m('br')
    ])
  }
}
