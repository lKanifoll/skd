'use strict'
import m from 'mithril'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import Navigation from '../components/navigation'

export default {
  view: () => {
    return m('cards_view', [
      m(Navigation, { path: 'cards' }),
      m('br'),
      m('.container', [
        m('.row', [
          m('.col.mb-4', m(CardList)),
          m('.col', m(CardForm))
        ])
      ]),
      m('br')
    ])
  }
}
