import m from 'mithril'
import validator from 'validator'
import IdentifierModel from '../../models/identifier'
import StaffModel from '../../models/staff'
import VisitorModel from '../../models/visitor'
import Status from '../status'
import TableList from '../table-list'
import CustomDialog from '../common/custom-dialog'

const MAX_PAGES = 7
const IDENTIFIER_FORMAT_MAP = {
  qr: 'QR-Код',
  barcode: 'Штрихкод',
  card: 'Карта'
}
const SORTING_DIRECTIONS = { 1: 'ASC', 2: 'DESC' }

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
    this.maxShowItems_ = 15

    this.searchQuery_ = ''
    this.searchMode_ = false
    this.searching_ = false
    this.searchCursor_ = 0
    this.cursors_ = []

    this.allChecked_ = false
    this.forceChecked = {}
    this._tableProps_ = []
    this.deleteDialog_ = null

    this.sortData = {
      id: +localStorage.getItem('sortId-identifier') || 0,
      name: localStorage.getItem('sortName-identifier') || ''
    }
  }

  oninit() {
    this.removed_ = false
  }

  oncreate() {
    m.mount(document.getElementById('card_list_status_container'), this.status_)

    // Get previos watched page
    const page = sessionStorage.getItem('cards_list_page')
    if (page) { this.page_ = Number.parseInt(page, 10) } else { this.page_ = 1 }

    if (Number.isNaN(this.page_) || this.page_ < 1) {
      this.page_ = 1
    }

    this.onPageSelected(this.page_)
    this.maxShowItems_ = this.onWindowResize()
  }

  onremove() {
    if (!this.searchMode_) {
      sessionStorage.setItem('cards_list_page', this.page_.toString())
    }
    this.removed_ = true
  }

  onWindowResize() {
    const winH = window.innerHeight
    const outer_space = 365
    return Math.floor((winH - outer_space) / 33)
  }

  async onReloadCards() {
    this.searchMode_ = false
    this.pages_ = []
    await this.loadCardsCount()
    await this.loadCards(this.page_)
  }

  async loadCardsCount() {
    const count = await IdentifierModel.count()
    this.cardsCount_ = count
    this.pagesCount_ = Math.ceil(this.cardsCount_ / this.maxShowItems_) || 1
    if (this.page_ > this.pagesCount_) { this.page_ = this.pagesCount_ }
    m.redraw()
  }

  async loadUsers(cards) {
    const promises = cards.map(async card => {
      if (card.user_uuid) {
        try {
          const employee = card.user_type === 'visitor' ? await VisitorModel.load(card.user_uuid) : await StaffModel.load(card.user_uuid)
          card.user_name = employee.full_name
        } catch (err) {
          this.status_.error = `Не удалось загрузить данные идентификатора: ${err.message}`
        }
      }
    })
    return Promise.all(promises)
  }

  async loadCards(page, force) {
    if (this.searchMode_) { this.onCardSearch(page); return }

    // Skip if in cache
    if (!force && this.pages_[page]) { return }
    try {
      this.loading_ = true
      this.status_.clear()
      if (page === 1 || this.cardsCount_ === 0) { await this.loadCardsCount() }

      const { id, name } = this.sortData

      this.pages_[page] = id
        ? await IdentifierModel.loadSortedPage(page, SORTING_DIRECTIONS[id], name, this.maxShowItems_)
        : await IdentifierModel.loadPage(page, this.maxShowItems_)

      await this.loadUsers(this.pages_[page])

      this.loading_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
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
    this.startIdx_ = (this.page_ - 1) * this.maxShowItems_ + 1

    if (!this.searchMode_) {
      sessionStorage.setItem('cards_list_page', this.page_.toString())
    }

    m.redraw()
  }

  onDeleteSelected() {
    let count = 0
    if (this.allChecked_) {
      count = this.cardsCount_ - Object.keys(this.forceChecked).length
    } else {
      for (const page of this.pages_) {
        if (!page) { continue }
        count += page.reduce((acc, card) => (card.checked ? ++acc : acc), 0)
      }
    }
    if (!count) { return }

    this.deleteDialog_ = m(CustomDialog, {
      header: 'Удаление идентификаторов',
      body: `Вы действительно хотите удалить ${count} идентификатор(ов)?`,
      confirmCb: () => { this.deleteSelected() },
      cancelCb: () => { this.deleteDialog_ = null },
    })
  }

  async deleteSelected() {
    this.status_.clear()
    this.loading_ = true

    let stopDelete_ = false

    this.deleteDialog_ = m(CustomDialog, {
      header: 'Удаление идентификаторов',
      body: 'Не покидайте страницу',
      showCancelBtn: false,
      showCancelCross: false,
      confirmBtnText: 'Остановить',
      confirmCb: () => { stopDelete_ = true; this.deleteDialog_ = null }
    })

    try {
      if (this.allChecked_) {
        for (;;) {
          await this.onCardSearch()
          this.loading_ = true
          if (!(this.pages_[1].length - Object.keys(this.forceChecked).length) || stopDelete_) { break }
          for (const card of this.pages_[1]) {
            if (this.removed_) { return }
            if (!this.forceChecked[card.code]) {
              await card.delete()
            }
            m.redraw()
          }
        }

        this.pages_ = []
        await this.onCardSearch()
        this.allChecked_ = false
      } else {
        for (let page = 1; page < this.pages_.length; ++page) {
          if (!this.pages_[page] || stopDelete_) { continue }
          for (const card of this.pages_[page]) {
            if (this.removed_) { return }
            if (card.checked) {
              await card.delete()
              m.redraw()
            }
          }
        }
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/cards' }); return }
      this.status_.error = `Ошибка при удалении идентификатора: ${err.message}`
      m.redraw()
    }

    this.loading_ = false
    this.deleteDialog_ = null
  }

  onDeleteCard(card) {
    this.status_.clear()
    card.delete()
      .then(() => m.redraw())
      .catch(err => {
        this.status_.error = `Ошибка при удалении идентификатора: ${err.message}`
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
      } else if (this.pageOffset_ === this.maxShowItems_) {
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
      } else if (this.pageOffset_ === -1 * this.maxShowItems_) {
        --this.page_
        this.pageOffset_ = 0
        await this.loadCards(this.page_)
        this.cards_ = this.pages_[this.page_].slice(0)
        if (this.page_ === 1) { this.prev_ = []; return }
        await this.loadCards(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      }

      if (this.prev_.length) {
        --this.startIdx_
        --this.pageOffset_
        this.cards_.unshift(this.prev_.pop())
        if (this.cards_.length > this.maxShowItems_) { this.next_.unshift(this.cards_.pop()) }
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
      const res = await IdentifierModel.search(+this.searchQuery_, this.searchCursor_, this.maxShowItems_)
      await this.loadUsers(res.identifiers)
      if ('count' in res) {
        this.cardsCount_ = res.count
        this.pagesCount_ = Math.ceil(res.count / this.maxShowItems_) || 1
        this.page_ = 1
        this.pages_ = []
        this.pages_[1] = res.identifiers
        this.cards_ = res.identifiers.slice(0)
        this.startIdx_ = 1
        this.pageOffset_ = 0
      } else {
        this.pages_[this.pages_.length] = res.identifiers
      }
      this.searchCursor_ = res.cursor
      this.searching_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/cards' }); return }
      this.status_.error = `Ошибка поиска: ${err.message}`
      this.searching_ = false
      m.redraw()
    }
  }

  onExport() {
    const forceCheckedLength = Object.keys(this.forceChecked).length
    if (this.allChecked_ && !forceCheckedLength) {
      if (this.cardsCount_ === 0) { return }

      if (this.searchMode_) {
        const search = this.searchQuery_
        m.route.set('/cards/export', { search })
      } else {
        m.route.set('/cards/export')
      }
      return
    }
    const cardList = []
    // Get list of selected cardList
    for (const page of this.pages_) {
      if (!page) { continue }
      for (const card of page) {
        if (card.checked) { cardList.push(card.code) }
        if (forceCheckedLength) {
          if (!this.forceChecked[card.code]) cardList.push(card.code)
        }
      }
    }

    if (!cardList.length) { return }

    m.route.set('/cards/export', { card_list: cardList })
  }

  onEdit() {
    const forceCheckedLength = Object.keys(this.forceChecked).length
    if (this.allChecked_ && !forceCheckedLength) {
      if (this.searchMode_) {
        m.route.set('/cards/editor', { search_query: this.searchQuery_ })
      } else {
        m.route.set('/cards/editor')
      }
      return
    }

    const codes = []
    for (const page of this.pages_) {
      if (!page) { continue }
      for (const card of page) {
        if (card.checked) { codes.push(card.code) }
        if (forceCheckedLength) {
          if (!this.forceChecked[card.code]) codes.push(card.code)
        }
      }
    }

    if (!codes.length) {
      if (this.searchMode_) { m.route.set('/cards/editor', { search_query: this.searchQuery_ }) }
      return
    }

    if (codes.length === 1) { m.route.set(`/card/${codes[0]}`); return }

    m.route.set('/cards/editor', { card_codes: codes })
  }

  async initSorting(page) {
    if (this.searchMode_) {
      await this.onStartSearch()
    } else {
      this.pages_ = []
      this.prev_ = []
      this.next_ = []
      await this.loadCards(page)
      this.visitors_ = this.pages_[page].slice(0)

      if (this.page_ > 1) {
        await this.loadCards(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      }

      if (this.page_ < this.pagesCount_) {
        await this.loadCards(this.page_ + 1)
        this.next_ = this.pages_[this.page_ + 1].slice(0)
      }
    }
  }

  setColumnSorting({ name, display_name }) {
    return {
      name,
      display_name,
      class: `sort-by ${this.sortData.name === name && this.sortData.id
        ? `sort-by-${SORTING_DIRECTIONS[this.sortData.id].toLowerCase()}`
        : 'sort-by-desc sort-by-asc'}`,
      onclick_func: async () => {
        localStorage.setItem('sortName-identifier', name)

        if (name !== this.sortData.name) {
          this.sortData.name = name
          this.sortData.id = 1
          localStorage.setItem('sortId-identifier', this.sortData.id.toString())
          return
        }

        this.sortData.name = name

        if (this.sortData.id === 2) {
          this.sortData.id = 0
        } else {
          ++this.sortData.id
        }
        localStorage.setItem('sortId-identifier', this.sortData.id.toString())

        await this.initSorting(this.page_)
      }
    }
  }

  setStyle4Table() {
    return [
      {
        name: 'checkbox',
        display_name: m('.custom-control.custom-checkbox', [
          m('input.custom-control-input', {
            type: 'checkbox',
            id: 'staff_all_check',
            checked: this.allChecked_,
            onclick: () => {
              this.allChecked_ = !this.allChecked_
              Object.values(this.forceChecked).forEach((card) => {
                card.checked = this.allChecked_
              })
              this.forceChecked = {}
            }
          }),
          m('label.custom-control-label', { for: 'staff_all_check' })
        ])
      },
      { name: '_idx', display_name: '#' },
      { name: 'code', display_name: 'Код' },
      { name: 'format', display_name: 'Формат' },
      { name: 'privilege', display_name: 'Уровень' },
      { name: 'disposable', display_name: 'Тип' },
      this.setColumnSorting({ name: 'active_from', display_name: 'Действет с', setAttr: { style: 'min-width: 120px; width: 200px' } }),
      this.setColumnSorting({ name: 'active_to', display_name: 'Действует до', setAttr: { style: 'min-width: 120px; width: 200px' } }),
      this.setColumnSorting({ name: 'user', display_name: 'Пользователь' }),
      { name: 'comment', display_name: 'Описание', setAttr: { width: 300 } }

    ]
  }

  setRow4Table(card, idx) {
    const obj = {}
    let user = null
    if (validator.isUUID(card.user_uuid)) {
      user = m(`a[href=/${card.user_type === 'visitor' ? 'visitor' : 'employee'}/${card.user_uuid}]`, { oncreate: m.route.link, onupdate: m.route.link }, card.user_name)
    } else {
      user = 'не привязана'
    }

    obj.checkbox = m('.custom-control.custom-checkbox', m('input.custom-control-input', {
      type: 'checkbox',
      id: `${card.code}_check`,
      checked: this.forceChecked[card.code] ? card.checked : (card.checked || this.allChecked_),
      onclick: () => {
        if (this.allChecked_ && !this.forceChecked[card.code]) {
          this.forceChecked[card.code] = card
          card.checked = false
        } else {
          delete this.forceChecked[card.code]
          card.checked = !card.checked
        }
      }
    }), m('label.custom-control-label', { for: `${card.code}_check` }))
    obj._idx = this.startIdx_ + idx
    obj.code = m(`a[href=/card/${card.code}]`, { oncreate: m.route.link, onupdate: m.route.link }, card.code)
    obj.privilege = card.privilege
    obj.disposable = card.disposable ? 'Разовый' : 'Многоразовый'
    obj.active_from = card.active_from_string
    obj.active_to = card.active_to_string
    obj.user = user
    obj.comment = card.comment
    obj.format = IDENTIFIER_FORMAT_MAP[card.format]

    obj.class = ''
    if (card.deleted) { obj.class = 'table-danger' } else if (card.checked || this.allChecked_) { obj.class = 'table-warning' }

    obj.onclick_func = () => {
      if (this.allChecked_ && !this.forceChecked[card.code]) {
        this.forceChecked[card.code] = card
        card.checked = false
      } else {
        delete this.forceChecked[card.code]
        card.checked = !card.checked
      }
    }

    return obj
  }

  view() {
    const pages = []
    if (this.pagesCount_ <= MAX_PAGES) {
      for (let i = 0; i < this.pagesCount_; ++i) {
        pages.push(i + 1)
      }
    } else if (this.page_ <= (MAX_PAGES - 1) / 2) {
      for (let i = 0; i < MAX_PAGES; ++i) {
        pages.push(i + 1)
      }
    } else if (this.page_ >= this.pagesCount_ - (MAX_PAGES - 1) / 2) {
      for (let i = 0; i < MAX_PAGES; ++i) {
        pages.push(i + this.pagesCount_ - MAX_PAGES + 1)
      }
    } else {
      for (let i = 0; i < MAX_PAGES; ++i) {
        pages.push(i + this.page_ - (MAX_PAGES - 1) / 2)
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
          this.searching_ || this.loading_
            ? m('button.btn.btn-outline-success.mr-2.mb-2', { type: 'submit', disabled: true }, m('.spinner-grow.spinner-grow-sm'))
            : [
              m('button.btn.btn-outline-success.mr-4.mb-2', { type: 'submit', disabled: false }, m('i.fa.fa-search')),
              m('span.font-weight-bold.mb-2', { style: 'white-space: nowrap' }, `Всего идентификаторов: ${this.cardsCount_}`)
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
            pages.map((page, idx) => {
              let cls = ''
              if (page === this.page_
                  || (this.pageOffset_ < 0 && page === this.page_ - 1 && !this.loading_)
                  || (this.pageOffset_ > 0 && page === this.page_ + 1 && !this.loading_)) {
                cls = 'active'
              }
              if (this.searchMode_ && !this.pages_[page]) { cls += ' disabled' }
              return m('li.page-item', { class: cls, key: idx }, m('a.page-link', {
                href: '#',
                onclick: event => { event.preventDefault(); this.onPageSelected(page) }
              }, page))
            }),
            m('li.page-item', { class: this.page_ === this.pagesCount_ ? 'disabled' : '' }, m('a.page-link', {
              href: '#',
              onclick: event => { event.preventDefault(); this.onNextPage() }
            }, m('i.fa.fa-angle-right'))),
            (this.searchMode_ && this.pages_.length <= this.pagesCount_)
              ? null
              : m('li.page-item', { class: this.page_ === this.pagesCount_ ? 'disabled' : '' }, m('a.page-link', {
                href: '#',
                onclick: event => { event.preventDefault(); this.onLastPage() }
              }, m('i.fa.fa-angle-double-right')))
          ]), // ul
        ])
      ]), // nav

      m('div', { onwheel: event => { this.onTableScroll(event); event.preventDefault() } }, [
        m(TableList, {
          data_title: this.setStyle4Table(),
          data_rows: this.cards_.map((card, idx) => this.setRow4Table(card, idx)),
          loading: this.loading_,
          button_group: [{
            class: '.btn-sm.btn-outline-success', icon: '.fa-plus', onclick_func: () => m.route.set('/cards/add'), title: 'Добавить'
          }, {
            class: '.btn-sm.btn-outline-dark', icon: '.fa-download', onclick_func: () => this.onExport(), title: 'Экспортировать'
          }, {
            class: '.btn-sm.btn-outline-dark', icon: '.fa-edit', onclick_func: () => this.onEdit(), title: 'Редактировать'
          }, {
            class: '.btn-sm.btn-outline-danger', icon: '.fa-trash-alt', onclick_func: () => this.onDeleteSelected(), title: 'Удалить'
          }]
        })
      ]),

      this.deleteDialog_
    ])
  }
}

export default CardList
