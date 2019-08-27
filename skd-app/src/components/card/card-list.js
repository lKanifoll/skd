'user strict'
import m from 'mithril'
import validator from 'validator'
import CardModel from '../../models/card'
import StaffModel from '../../models/staff'
import Status from '../status'

const theads = ['Код', 'Уровень', 'Пользователь', 'Описание', '']

class CardList {
  constructor() {
    this.cards_ = []
    this.status_ = new Status()
    this.page_ = 1
    this.cardsCount_ = 0
    this.pagesCount_ = 0
  }

  oncreate() {
    m.mount(document.getElementById('card_list_status_container'), this.status_)
    this.loadCardsCount()
    this.loadCards()
  }

  loadCardsCount() {
    CardModel.count()
      .then(count => {
        this.cardsCount_ = count
        this.pagesCount_ = Math.ceil(this.cardsCount_/CardModel.PAGE_SIZE)
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = err.message
      })
  }

  loadCards() {
    this.status_.clear()
    CardModel.loadPage(this.page_)
      .then(cards => {
        const promises = cards.map(async card => {
          if (card.user_uuid) {
            try {
              const employee = await StaffModel.load(card.user_uuid)
              card.user_name = employee.full_name
            } catch(err) {
              this.status_.error = `Не удалось загрузить данные сотрудника: ${err.message}`
            }
          }
        })
        return Promise.all(promises).then(() => cards)
      })
      .then(cards => {
        this.cards_ = cards
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login') }
        else { this.status_.error = err.message }
      })
  }

  onPrevPage() {
    if (this.page_ <= 1) { return }
    --this.page_
    this.loadCards()
  }

  onNextPage() {
    if (this.page_ >= this.pagesCount_) { return }
    ++this.page_
    this.loadCards()
  }

  onPageSelected(page) {
    this.page_ = page
    this.loadCards()
  }

  deleteCard(card) {
    this.status_.clear()
    card.delete()
      .then(() => {
        this.status_.success = `Карта ${card.code} успешно удалена`
        this.cards_ = CardModel.getLoadedCards()
      })
      .catch(err => {
        this.status_.error = `Ошибка при удалении карты: ${err.message}`
      })
  }

  view() {
    const pages = []
    for (let i = 0; i < this.pagesCount_; ++i) {
      pages.push(i + 1)
    }

    return m('card_list', [
      m('#card_list_status_container'),

      // Pagination
      m('nav', [
        m('ul.pagination.justify-content-center', [
          m('li.page-item', { class: this.page_ === 1 ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            disabled: this.page_ === 1,
            onclick: event => { event.preventDefault(); this.onPrevPage() }
          }, m('i.fa.fa-angle-double-left'))),
          pages.map(page => {
            return m('li.page-item', { class: page === this.page_ ? 'active' : '' }, m('a.page-link', {
              href: '#',
              onclick: event => { event.preventDefault(); this.onPageSelected(page) }
            }, page))
          }),
          m('li.page-item', { class: this.page_ === this.pagesCount_ ? 'disabled' : '' }, m('a.page-link', {
            href: '#',
            disabled: this.page_ === this.pagesCount_,
            onclick: event => { event.preventDefault(); this.onNextPage() }
          }, m('i.fa.fa-angle-double-right')))
        ]),
      ]), // nav

      // Cards table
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
            m('td.align-middle', m(`a[href=/cards/${card.code}]`, { oncreate: m.route.link }, card.code)),
            m('td.align-middle', `${card.privilege}`),
            user,
            m('td.align-middle', `${card.comment}`),
            m('td.align-middle', m('button.btn.btn-outline-danger.btn-sm', {
              onclick: () => { this.deleteCard(card) }
            }, m('i.fa.fa-trash')))
          ])
        }))
      ]), // table
    ])
  }
}

export default CardList
