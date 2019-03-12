'user strict'
import m from 'mithril'
import validator from 'validator'
import CardModel from '../models/card'
import StaffModel from '../models/staff'

const theads = ['Код', 'Уровень', 'Пользователь', 'Описание', '']

class CardList {
  constructor() {
    this.cards_ = []
  }

  clearStatus() {
    m.render(document.getElementById('card_list_status_container'), null)
  }

  set success(message) {
    m.render(document.getElementById('card_list_status_container'), m('div.alert.alert-success', { role: 'alert' }, message))
  }

  set error(message) {
    m.render(document.getElementById('card_list_status_container'), m('div.alert.alert-danger', { role: 'alert' }, message))
  }

  update() {
    this.clearStatus()
    CardModel.loadAll()
      .then(cards => {
        const promises = cards.map(async (card) => {
          if (card.user_uuid) {
            try {
              const employee = await StaffModel.load(card.user_uuid)
              card.user_name = employee.full_name
            } catch(err) {
              ;;
            }
          }
        })
        return Promise.all(promises).then(() => cards)
      })
      .then(cards => {
        this.cards_ = cards
      })
      .catch(err => {
        this.error = err.message
      })
  }

  deleteCard(card) {
    this.clearStatus()
    card.delete()
      .then(() => {
        this.success = `Карта ${card.code} успешно удалена`
        this.cards_ = CardModel.getLoadedCards()
      })
      .catch(err => {
        this.error = `Ошибка при удалении карты: ${err.message}`
      })
  }

  view() {
    return m('CardList', [
      m('#card_list_status_container'),
      m('table.table.table-hover.table-sm', [
        m('thead', { class: 'thead-dark' }, m('tr', theads.map((thead, idx) => { return m('th', { key: `thead#${idx}`, scop: 'col' }, thead) }))),
        m('tbody', this.cards_.map((card, idx) => {
          let user = null
          if (validator.isUUID(card.user_uuid)) {
            user = m('td', m(`a[href=/staff/${card.user_uuid}]`, { oncreate: m.route.link }, card.user_name))
          } else {
            user = m('td', 'не привязана')
          }
          return m('tr', { key: `card#${idx}`, scope: 'row' }, [
            m('td', { class: 'align-middle' }, m(`a[href=/cards/${card.code}]`, { oncreate: m.route.link }, card.code)),
            m('td', { class: 'align-middle' }, `${card.privilege}`),
            user,
            m('td', { class: 'align-middle' }, `${card.comment}`),
            m('td', { class: 'align-middle' }, m('button', { class: 'btn btn-outline-danger btn-sm', onclick: () => { this.deleteCard(card) } }, 'X'))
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
