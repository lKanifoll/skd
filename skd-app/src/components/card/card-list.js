'user strict'
import m from 'mithril'
import validator from 'validator'
import CardModel from '../../models/card'
import StaffModel from '../../models/staff'
import Status from '../status'

const MAX_PAGES = 7

class CardList {
  constructor() {
    this.cards_ = []
    this.status_ = new Status()

    this.pages_ = []
    this.prev_ = []
    this.next_ = []
    this.page_ = 1
    this.cardsCount_ = 0
    this.pagesCount_ = 0
    this.startIdx_ = 1
    this.loading_ = false
    this.pageOffset_ = 0

    this.searchQuery_ = ''
    this.searchMode_ = false
    this.searching_ = false
    this.searchCursor_ = 0
    this.cursors_ = []
  }

  oncreate() {
    m.mount(document.getElementById('card_list_status_container'), this.status_)

    // Get previos watched page
    const page = sessionStorage.getItem('cards_list_page')
    if (page) { this.page_ = parseInt(page, 10) }
    else { this.page_ = 1 }

    if (Number.isNaN(this.page_) || this.page_ < 1) {
      this.page_ = 1
    }

    this.onPageSelected(this.page_)
  }

  onremove() {
    if (!this.searchMode_) {
      sessionStorage.setItem('cards_list_page', this.page_.toString())
    }
  }

  async onReloadCards() {
    this.searchMode_ = false
    this.pages_ = []
    await this.loadCardsCount()
    await this.loadCards(this.page_)
  }

  async loadCardsCount() {
    const count = await CardModel.count()
    this.cardsCount_ = count
    this.pagesCount_ = Math.ceil(this.cardsCount_/CardModel.PAGE_SIZE) || 1
    if (this.page_ > this.pagesCount_) { this.page_ = this.pagesCount_ }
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

  async loadCards(page, force) {
    if (this.searchMode_) { return this.onCardSearch(page) }

    // Skip if in cache
    if (!force && this.pages_[page]) { return }
    try {
      this.loading_ = true
      this.status_.clear()
      await this.loadCardsCount()

      this.pages_[page] = await CardModel.loadPage(page)
      await this.loadUsers(this.pages_[page])

      this.loading_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Не удалось загрузить данные: ${err.message}`
      this.loading_ = false
      this.pages_[page] = []
      m.redraw()
    }
  }

  onFirstPage() {
    this.page_ = 1
    this.onPageSelected(this.page_)
  }

  onLastPage() {
    this.page_ = this.pagesCount_
    this.onPageSelected(this.page_)
  }

  onPrevPage() {
    if (this.loading_ || this.searching_ || this.page_ <= 1) { return }
    --this.page_
    this.onPageSelected(this.page_)
  }

  onNextPage() {
    if (this.loading_ || this.searching_ || this.page_ >= this.pagesCount_) { return }
    ++this.page_
    this.onPageSelected(this.page_)
  }

  async onPageSelected(page) {
    if (this.loading_ || this.searching_) { return }

    this.page_ = page
    await this.loadCards(page)
    if (this.page_ !== page) { await this.loadCards(this.page_) }
    this.cards_ = this.pages_[this.page_].slice(0)
    this.prev_ = []
    this.next_ = []
    if (this.page_ > 1) {
      await this.loadCards(this.page_ - 1)
      this.prev_ = this.pages_[this.page_ - 1].slice(0)
    }
    if (this.page_ < this.pagesCount_) {
      await this.loadCards(this.page_ + 1)
      this.next_ = this.pages_[this.page_ + 1].slice(0)
    }
    this.pageOffset_ = 0
    this.startIdx_ = (this.page_ - 1)*CardModel.PAGE_SIZE + 1

    if (!this.searchMode_) {
      sessionStorage.setItem('cards_list_page', this.page_.toString())
    }

    m.redraw()
  }

  onDeleteCard(card) {
    this.status_.clear()
    card.delete()
      .then(() => m.redraw())
      .catch(err => {
        this.status_.error = `Ошибка при удалении карты: ${err.message}`
      })
  }

  async onTableScroll(event) {
    if (this.loading_ || this.searching_) { return }

    if (event.deltaY > 0) {
      // Forward
      if (this.pageOffset_ === 0) {
        this.cards_ = this.pages_[this.page_].slice(0)
        await this.loadCards(this.page_ + 1)
        this.next_ = this.pages_[this.page_ + 1].slice(0)
        if (this.page_ > 1) {
          this.prev_ = this.pages_[this.page_ - 1].slice(0)
        } else {
          this.prev_ = []
        }
      } else if (this.pageOffset_ === CardModel.PAGE_SIZE) {
        if (this.page_ === this.pagesCount_) { return }
        this.prev_ = this.pages_[this.page_].slice(0)
        ++this.page_
        await this.loadCards(this.page_)
        this.cards_ = this.pages_[this.page_].slice(0)
        await this.loadCards(this.page_ + 1)
        this.next_ = this.pages_[this.page_ + 1].slice(0)
        this.pageOffset_ = 0
      }

      if (this.next_.length) {
        ++this.startIdx_
        ++this.pageOffset_
        this.prev_.push(this.cards_.shift())
        this.cards_.push(this.next_.shift())
      }
      m.redraw()
    } else {
      // Backward
      if (this.pageOffset_ === 0) {
        this.cards_ = this.pages_[this.page_].slice(0)
        if (this.page_ < this.pagesCount_) {
          await this.loadCards(this.page_ + 1)
          this.next_ = this.pages_[this.page_ + 1].slice(0)
        } else {
          this.next_ = []
        }
        if (this.page_ === 1) { this.prev_ = []; return }
        await this.loadCards(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      } else if (this.pageOffset_ === -1*CardModel.PAGE_SIZE) {
        --this.page_
        this.pageOffset_ = 0
        await this.loadCards(this.page_)
        this.cards_ = this.pages_[this.page_].slice(0)
        if (this.page_ == 1) { this.prev_ = []; return }
        await this.loadCards(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      }

      if (this.prev_.length) {
        --this.startIdx_
        --this.pageOffset_
        this.cards_.unshift(this.prev_.pop())
        if (this.cards_.length > CardModel.PAGE_SIZE) { this.next_.unshift(this.cards_.pop()) }
      }
    }
  }

  validateSearchQuery() {
    const code = this.searchQuery_
    if (this.searchQuery_ && (!code || !validator.isNumeric(code, { no_symbols: true }))) {
      return false
    }

    return true
  }

  async onCardSearch(page) {
    // If no search query, just load all cards
    if (!this.searchQuery_) {
      this.searchMode_ = false
      this.page_ = 1
      this.pages_ = []
      await this.loadCards(1)
      this.cards_ = this.pages_[1]
      return
    }

    if (!this.validateSearchQuery()) { return }

    this.searchMode_ = true

    // Skip if already in cache
    if (page && this.pages_[page]) { return }
    if (page > this.pagesCount_) { this.pages_[page] = []; return }

    try {
      this.searching_ = true
      const res = await CardModel.search(this.searchQuery_, this.searchCursor_)
      await this.loadUsers(res.cards)
      if ('count' in res) {
        this.cardsCount_ = res.count
        this.pagesCount_ = Math.ceil(res.count/CardModel.PAGE_SIZE) || 1
        this.page_ = 1
        this.pages_ = []
        this.pages_[1] = res.cards
        this.cards_ = res.cards.slice(0)
        this.startIdx_ = 1
        this.pageOffset_ = 0
      } else {
        this.pages_[this.pages_.length] = res.cards
      }
      this.searchCursor_ = res.cursor
      this.searching_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login') }
      this.status_.error = `Ошибка поиска: ${err.message}`
      this.searching_ = false
      m.redraw()
    }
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

      // Controls
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-3', [
        m('form.form-inline.mt-2.mr-2', { onsubmit: event => { event.preventDefault(); this.onCardSearch() } }, [
          m('input.form-control.mr-2.mb-2', {
            type: 'search',
            placeholder: 'Поиск',
            style: 'min-width: 350px',
            value: this.searchQuery_,
            oninput: event => {
              this.searchQuery_ = event.target.value
              if (!this.validateSearchQuery()) {
                event.target.classList.add('is-invalid')
              } else {
                if (!this.loading_) {
                  this.searchCursor_ = 0
                  this.searchMode_ = false
                  this.pages_ = []
                  this.cards_ = []
                  this.page_ = 1
                  this.pagesCount_ = 0
                  this.cardsCount_ = 0
                  this.onCardSearch()
                }
                event.target.classList.remove('is-invalid')
              }
            }
          }),
          this.searching_ || this.loading_ ?
            m('button.btn.btn-outline-success.mr-2.mb-2', { type: 'submit', disabled: true }, m('.spinner-grow.spinner-grow-sm')):
            [
              m('button.btn.btn-outline-success.mr-4.mb-2', { type: 'submit', disabled: false }, m('i.fa.fa-search')),
              m('span.font-weight-bold.mb-2', { style: 'white-space: nowrap' }, 'Всего карт: ' + this.cardsCount_)
            ]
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
            m('li.page-item', { class: this.page_ === 1 ? 'disabled' : '' }, m('a.page-link', {
              href: '#',
              disabled: this.page_ === 1,
              onclick: event => { event.preventDefault(); this.onPrevPage() }
            }, m('i.fa.fa-angle-left'))),
            pages.map(page => {
              let cls = ''
              if (page === this.page_ ||
                (this.pageOffset_ < 0 && page === this.page_ - 1 && !this.loading_) ||
                (this.pageOffset_ > 0 && page === this.page_ + 1 && !this.loading_)) {
                  cls = 'active'
              }
              if (this.searchMode_ && !this.pages_[page]) { cls += ' disabled' }
              return m('li.page-item', { class: cls }, m('a.page-link', {
                href: '#',
                onclick: event => { event.preventDefault(); this.onPageSelected(page) }
              }, page))
            }),
            m('li.page-item', { class: this.page_ === this.pagesCount_ ? 'disabled' : '' }, m('a.page-link', {
              href: '#',
              onclick: event => { event.preventDefault(); this.onNextPage() }
            }, m('i.fa.fa-angle-right'))),
            this.searchMode_ && this.pages_.length <= this.pagesCount_ ? null :
              m('li.page-item', { class: this.page_ === this.pagesCount_ ? 'disabled' : '' }, m('a.page-link', {
                href: '#',
                onclick: event => { event.preventDefault(); this.onLastPage() }
              }, m('i.fa.fa-angle-double-right')))
          ]), //ul
        ])
      ]), // nav

      // Cards table
      m('table.table.table-hover.table-sm', { onwheel: event => { event.preventDefault(); this.onTableScroll(event) } }, [
        m('thead', { class: 'thead-dark' }, m('tr', [
          m('th.text-right', '#'),
          ['Код', 'Уровень', 'Тип', 'Время действия', 'Пользователь', 'Описание', ''].map((thead, idx) => {
            return m('th', { key: `thead#${idx}` }, thead)
          })
        ])),
        m('tbody', [
          this.cards_.map((card, idx) => {
            let user = null
            if (validator.isUUID(card.user_uuid)) {
              user = m('td', m(`a[href=/employee/${card.user_uuid}]`, { oncreate: m.route.link }, card.user_name))
            } else {
              user = m('td', 'не привязана')
            }
            return m('tr', { key: `card#${idx}`, class: card.deleted ? 'table-danger' : '' }, [
              m('td.align-middle.text-right', `${this.startIdx_ + idx}`),
              m('td.align-middle', m(`a[href=/card/${card.code}]`, { oncreate: m.route.link }, card.code)),
              m('td.align-middle', `${card.privilege}`),
              m('td.align-middle', card.disposable ? 'Разовая' : 'Многоразовая'),
              m('td.align-middle', { class: card.expire < Date.now() ? 'text-danger' : '' }, card.expire_string),
              user,
              m('td.align-middle', `${card.comment}`),
              m('td.align-middle', m('button.btn.btn-outline-danger.btn-sm', {
                type: 'button',
                disabled: card.deleted,
                onclick: () => { this.onDeleteCard(card) }
              }, m('i.fas.fa-trash-alt')))
            ])
        }),
        // Loding
        this.loading_ || this.searching_ ?
          m('tr', m('td.text-center', { colspan: 6 }, m('.spinner-border.spinner-border-sm'))) : null
      ]) // tbody
      ]), // table
    ])
  }
}

export default CardList
