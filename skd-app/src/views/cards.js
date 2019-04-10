'use strict'
import m from 'mithril'
import CardList from '../components/card/card-list'
import CardForm from '../components/card/card-add'
import Navigation from '../components/navigation'

export default {
  view: () => {
    return m('cards_view', [
      m(Navigation, { path: 'card' }),
      m('br'),
      m('div', { class: 'container' }, [
        m('div', { class: 'row' }, [
          m('div', { class: 'col' }, m(CardList)),
          m('div', { class: 'col' }, m(CardForm))
        ])
      ])
    ])
  }
}
