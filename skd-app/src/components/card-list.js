'user strict'
import m from 'mithril'
import validator from 'validator'
import CardModel from '../models/card'

const theads = ['Код', 'Уровень', 'Пользователь', 'Описание', '']

class CardList {
  constructor() {
    this.cards_ = []
  }

  update() {
    CardModel.loadAll().then(cards => {
      this.cards_ = cards
    })
  }

  view() {
    return m('CardList', [
      m('table', { class: 'table table-hover' }, [
        m('thead', { class: 'thead-dark' }, m('tr', theads.map((thead, idx) => { return m('th', { key: `thead#${idx}`, scop: 'col' }, thead) }))),
        m('tbody', this.cards_.map((card, idx) => {
          let user = null
          if (validator.isUUID(card.user_uuid)) {
            user = m('td', m(`a[href=/staff/${card.user_uuid}]`, { oncreate: m.route.link }, card.user_uuid))
          } else {
            user = m('td', 'не привязана')
          }
          return m('tr', { key: `card#${idx}`, scope: 'row' }, [
            m('td', { class: 'align-middle' }, m(`a[href=/cards/${card.code}]`, { oncreate: m.route.link }, card.code)),
            m('td', { class: 'align-middle' }, `${card.privilege}`),
            user,
            m('td', { class: 'align-middle' }, `${card.comment}`),
            m('td', { class: 'align-middle' }, m('button', { class: 'btn btn-outline-danger btn-sm' }, 'X'))
          ])
        }))
      ]),
      m('br'),
      m('button', { class: 'btn btn-outline-dark', onclick: () => { this.update() } }, 'Обновить')
    ])
  }

  oncreate() {
    this.update()
  }
}

export default CardList
