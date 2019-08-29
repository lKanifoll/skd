'user strict'
import m from 'mithril'
import validator from 'validator'
import CardModel from '../../models/card'
import StaffModel from '../../models/staff'
import Status from '../status'

const theads = ['Код', 'Уровень', 'Пользователь', 'Описание', '']
const MAX_PAGES = 7

class CardList {
  constructor() {
    this.cards_ = []
    this.status_ = new Status()
    this.prev_ = []
    this.next_ = []
    this.page_ = 1
    this.cardsCount_ = 0
    this.pagesCount_ = 0
    this.startIdx_ = 1
    this.loading_ = false
    this.pageOffset_ = 0

    this.searchCode_ = ''
    this.searchMode_ = false
  }

  oncreate() {
    m.mount(document.getElementById('card_list_status_container'), this.status_)

    // Get previos watched page
    const page = sessionStorage.getItem('cards_list_page')
    if (page) { this.page_ = parseInt(page, 10) }
    else { this.page_ = 1 }

    this.loadCards()
  }

  onremove() {
    sessionStorage.setItem('cards_list_page', this.page_.toString())
  }

  async loadCardsCount() {
    const count = await CardModel.count()
    this.cardsCount_ = count
    this.pagesCount_ = Math.ceil(this.cardsCount_/CardModel.PAGE_SIZE)
    if (this.page_ > this.pagesCount_) { this.page_ = 1 }
    m.redraw()
  }

  async loadUsers(cards) {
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
    return Promise.all(promises)
  }

  async loadCards() {
    try {
      this.loading_ = true
      this.status_.clear()
      await this.loadCardsCount()
      this.startIdx_ = (this.page_ - 1)*CardModel.PAGE_SIZE + 1
      this.pageOffset_ = 0

      // Load current page
      this.cards_ = await CardModel.loadPage(this.page_)
      await this.loadUsers(this.cards_)
      this.prev_.length = 0
      this.next_.length = 0
      if (this.page_ > 1) {
        this.prev_ = await CardModel.loadPage(this.page_ - 1)
        await this.loadUsers(this.prev_)
      }
      if (this.pagesCount_ > this.page_) {
        this.next_ = await CardModel.loadPage(this.page_ + 1)
        await this.loadUsers(this.next_)
      }

      this.loading_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Не удалось загрузить данные: ${err.message}`
      this.loading_ = false
      m.redraw()
    }
  }

  onFirstPage() {
    this.page_ = 1
    this.loadCards()
  }

  onLastPage() {
    this.page_ = this.pagesCount_
    this.loadCards()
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
        this.loadCards()
      })
      .catch(err => {
        this.status_.error = `Ошибка при удалении карты: ${err.message}`
      })
  }

  onTableScroll(event) {
    if (this.loading_) { return }
    if (event.deltaY > 0) {
      // Forward
      if (this.next_.length) {
        ++this.startIdx_
        ++this.pageOffset_
        this.prev_.push(this.cards_.shift())
        this.cards_.push(this.next_.shift())
        if (!this.next_.length && this.page_ < this.pagesCount_ - 1) { ++this.page_ && this.loadCards() }
      }
    } else {
      // Backward
      if (this.prev_.length) {
        --this.startIdx_
        --this.pageOffset_
        this.cards_.unshift(this.prev_.pop())
        if (this.cards_.length >= CardModel.PAGE_SIZE) { this.next_.unshift(this.cards_.pop()) }

        if (!this.prev_.length && this.page_ > 1) { --this.page_ && this.loadCards() }
      }
    }
  }

  onCardSearch() {
    // this.searchCode_
  }

  view() {
    const pages = []
    if (this.pagesCount_ <= MAX_PAGES) {
      for (let i = 0; i < this.pagesCount_; ++i) {
        pages.push(i + 1)
      }
    } else {
      if (this.page_ <= (MAX_PAGES-1)/2) {
        for (let i = 0; i < MAX_PAGES; ++i) {
          pages.push(i + 1)
        }
      } else if (this.page_ >= this.pagesCount_ - (MAX_PAGES-1)/2) {
        for (let i = 0; i < MAX_PAGES; ++i) {
          pages.push(i + this.pagesCount_ - MAX_PAGES + 1)
        }
      } else {
        for (let i = 0; i < MAX_PAGES; ++i) {
          pages.push(i + this.page_ - (MAX_PAGES-1)/2)
        }
      }
    }

    return m('card_list', [
      m('#card_list_status_container'),

      // Search
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-3', [
        m('form.form-inline.my-2.mr-2', { onsubmit: event => { event.preventDefault(); this.onCardSearch() } }, [
          m('input.form-control.mr-2', {
            type: 'search',
            placeholder: 'Поиск',
            value: this.searchCode_,
            oninput: event => {
              this.searchCode_ = event.target.value
              const code = parseInt(event.target.value, 10)
              if (this.searchCode_ && (!code || Number.isNaN(code))) {
                event.target.classList.add('is-invalid')
              } else {
                event.target.classList.remove('is-invalid')
              }
            }
          }),
          m('button.btn.btn-outline-success', { type: 'submit', disabled: !this.searchCode_ }, m('i.fa.fa-search')),
        ]), // form
      ]),

      // Pagination
      m('nav', [
        m('div', [
          m('ul.pagination.justify-content-center', [
            m('li.page-item', { class: this.page_ === 1 ? 'disabled' : '' }, m('a.page-link', {
              href: '#',
              disabled: this.page_ === 1,
              onclick: event => { event.preventDefault(); this.onFirstPage() }
            }, m('i.fa.fa-angle-double-left'))),
            pages.map(page => {
              let cls = ''
              if (page === this.page_ ||
                (this.pageOffset_ < 0 && page === this.page_ - 1 && !this.loading_) ||
                (this.pageOffset_ > 0 && page === this.page_ + 1 && !this.loading_)) {
                  cls = 'active'
                }
                return m('li.page-item', { class: cls }, m('a.page-link', {
                  href: '#',
                  onclick: event => { event.preventDefault(); this.onPageSelected(page) }
                }, page))
              }),
              m('li.page-item', { class: this.page_ === this.pagesCount_ ? 'disabled' : '' }, m('a.page-link', {
                href: '#',
                disabled: this.page_ === this.pagesCount_,
                onclick: event => { event.preventDefault(); this.onLastPage() }
              }, m('i.fa.fa-angle-double-right')))
            ]), //ul
        ])
      ]), // nav

      // Cards table
      m('table.table.table-hover.table-sm', { onwheel: event => { event.preventDefault(); this.onTableScroll(event) } }, [
        m('thead', { class: 'thead-dark' }, m('tr', [
          m('th.text-right', '#'),
          theads.map((thead, idx) => { return m('th', { key: `thead#${idx}` }, thead) })
        ])),
        m('tbody', [
          this.cards_.map((card, idx) => {
            let user = null
            if (validator.isUUID(card.user_uuid)) {
              user = m('td', m(`a[href=/staff/${card.user_uuid}]`, { oncreate: m.route.link }, card.user_name))
            } else {
              user = m('td', 'не привязана')
            }
            return m('tr', { key: `card#${idx}` }, [
              m('td.align-middle.text-right', `${this.startIdx_ + idx}`),
              m('td.align-middle', m(`a[href=/card/${card.code}]`, { oncreate: m.route.link }, card.code)),
              m('td.align-middle', `${card.privilege}`),
              user,
              m('td.align-middle', `${card.comment}`),
              m('td.align-middle', m('button.btn.btn-outline-danger.btn-sm', {
                type: 'button',
                onclick: () => { this.deleteCard(card) }
              }, m('i.fa.fa-trash')))
            ])
        }),
        // Loding
        this.loading_ ?
          m('tr', m('td.text-center', { colspan: 6 }, m('.spinner-border.spinner-border-sm'))) :
          m('tr', m('td.text-center', { colspan: 6 }, m('span.font-weight-bold', 'Всего карт: ' + this.cardsCount_)))
      ]) // tbody
      ]), // table
    ])
  }
}

export default CardList
