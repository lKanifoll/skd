'use strict'
import m from 'mithril'
import CardModel from '../../models/card'
import jquery from 'jquery'

export default class StaffCardsSelect {
  constructor() {
    this.cardsCount_ = 0
    this.cards_ = []
    this.onError_ = () => {}
    this.onCardAdd_ = () => {}
    this.cardCode_ = ''
  }

  oncreate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onCardAdd_ = vnode.attrs.on_card_add_cb || this.onCardAdd_

    jquery('#cards_select_dropdown').on('shown.bs.dropdown', () => m.redraw())

    CardModel.count()
      .then(count => {
        this.cardsCount_ = count
        return CardModel.loadPage(1)
      })
      .then(cards => {
        this.cards_ = cards
        if (cards.length > 10) {
          this.cards_ = cards.slice(0, 10)
        }
      })
      .catch(err => this.onError_(err))
  }

  onupdate(vnode) {
    this.onError_ = vnode.attrs.on_error_cb || this.onError_
    this.onCardAdd_ = vnode.attrs.on_card_add_cb || this.onCardAdd_
  }

  onAddCard() {
    // this.onCardAdd_(card)
  }

  view() {
    return m('', [
      m('form', { onsubmit: event => { event.preventDefault(); this.onAddCard() } }, [
        m('.input-group', [
          m('.input-group-prepend', m('button.btn.btn-outline-success', { type: 'submit' }, m('i.fa.fa-plus'))),
          m('.dropdown#cards_select_dropdown.d-flex.flex-grow-1', [
            m('input.form-control', {
              type: 'text',
              'data-toggle': 'dropdown',
              'aria-expanded': false,
              value: this.cardCode_,
              oninput: event => {
                this.cardCode_ = event.target.value
                const code = parseInt(this.cardCode_)
                if (Number.isNaN(code)) {
                  event.target.classList.add('is-inavlid')
                } else {
                  event.target.classList.remove('is-invalid')
                }
              }
            }),
            m('.dropdown-menu', { type: 'button' }, [
              this.cards_.map(card => {
                return m('a.dropdown-item[href=#]', {
                  onclick: event => { event.preventDefault(); this.cardCode_ = card.code }
                }, card.description)
              }),
              this.cardsCount_ > 10 ?
                m('a.dropdown-item.disabled[href=#].text-center', {
                  onclick: event => { event.preventDefault(); }
                }, '...') : null
            ])
          ]) // dropdown
        ]),
      ])
    ])
  }
}
