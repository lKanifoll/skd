'use strict'
import m from 'mithril'
import Navigation from '../components/navigation'
import CardEdit from '../components/card/card-edit'

export default class CardView {
  view() {
    return m('card_view', [
      m(Navigation),
      m('br'),
      m('.container', m(CardEdit)),
      m('br')
    ])
  }
}
