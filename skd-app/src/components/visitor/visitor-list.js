import m from 'mithril'
import { DateTime } from 'luxon'
import Util from '../../utils/util'
import VisitorModel from '../../models/visitor'
import AccessProfileModel from '../../models/access-profile'
import Status from '../status'
import TableList from '../table-list'
import CustomDialog from '../common/custom-dialog'
import FloatingImage from '../floating-image'
import VisitorPropertyModel from '../../models/visitor-property'
import DirectoryModel from '../../models/directory'
import Popover from '../../../node_modules/bootstrap/js/src/popover'

// TODO: Вынести одинаковую логику и стили для staff и visitor, возможно и таблицу с идентификаторами
const MAX_PAGES = 7
const SORTING_DIRECTIONS = { 1: 'ASC', 2: 'DESC' }
const IDENTIFIER_FORMAT_MAP = {
  qr: 'QR-Код',
  barcode: 'Штрихкод',
  card: 'Карта'
}

const getVisitorStatusMap = (colored = false) => ({
  'ACTIVE:INNER': colored ? m('span.text-success', 'Активен: На территории') : 'Активен: На территории',
  'ACTIVE:OUTER': 'Активен: Вышел',
  'NOT-COME': 'Не пришел',
  VIOLATION: colored ? m('span.text-danger', 'Нарушение') : 'Нарушение',
  WAITING: 'Ожидается',
  ARCHIVE: 'Архив',
  BANNED: 'Заблокирован',
})

class VisitorsList {
  constructor() {
    this.profiles_ = []
    this.search_ = ''
    this.allChecked_ = false
    this.forceChecked = {}
    this.tableProps_ = []
    this.status_ = new Status()
    this.visitors_ = []
    this.searchMode_ = false
    this.directories_ = []
    this.filters_ = []
    this.filterProp_ = null
    this.filterProp2_ = null
    this.filterDirectory_ = null
    this.filterDirectory2_ = null
    this.filterValue_ = ''
    this.filterValue2_ = ''
    this.sortData = { name: '', id: 0 }

    this.pages_ = []
    this.prev_ = []
    this.next_ = []
    this.page_ = 1
    this.pagesCount_ = 0
    this.visitorsCount_ = 0
    this.loading_ = false
    this.searchCursor_ = 0
    this.startIdx_ = 1
    this.pageOffset_ = 0
    this.maxShowItems_ = 15

    this.imageTimer_ = null
    this.floatingEmployee_ = null
    this.needSearch_ = false

    this.imageSkipAnimation_ = false
    this.imageSkipAnimationTimer_ = null

    this._tableProps_ = []
    this.navPages_ = []
    this.deleteDialog_ = null
    this.stopDelete_ = false
    this.chart = null

    this.sortData = {
      id: +localStorage.getItem('sortId-visitor') || 0,
      name: localStorage.getItem('sortName-visitor') || ''
    }
  }

  oninit() {
    this.removed_ = false
  }

  onupdate() {
    const popoverTriggerList = document.querySelectorAll('[data-toggle="popover"]')
    Array.from(popoverTriggerList).map(item => new Popover(item))
  }

  oncreate() {
    m.mount(document.getElementById('staff_list_status'), this.status_)
    document.getElementById('fio_search_input').focus()

    // Get previous watched page
    const page = sessionStorage.getItem('staff_list_page')
    if (page) { this.page_ = Number.parseInt(page, 10) } else { this.page_ = 1 }

    if (Number.isNaN(this.page_) || this.page_ < 1) {
      this.page_ = 1
    }

    AccessProfileModel.loadAll()
      .then(profiles => {
        this.profiles_ = profiles
        return this.onPageSelected(this.page_)
      })
      .then(() => this.loadUserProfiles())
      .then(() => VisitorPropertyModel.loadAll())
      .then(props => {
        this.tableProps_ = props.filter(prop => prop.show_in_search && !prop.default)
        this.filters_ = this.tableProps_.filter(prop => prop.type === 'directory_entry')
        this.filters_.push(new VisitorPropertyModel({ display_name: 'Статус', name: 'status', value_directory: 'status' }))
        return this.loadDirectories(this.filters_.map(filter => filter.value_directory))
      })
      .then((directories) => {
        this.directories_ = directories
        this.directories_.push(new DirectoryModel({ name: 'status', values: Object.keys(getVisitorStatusMap()) }))
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/visitors' }); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
    this.maxShowItems_ = this.onWindowResize()
  }

  onWindowResize() {
    const winH = window.innerHeight
    const outer_space = 365
    return Math.floor((winH - outer_space) / 33)
  }

  onremove() {
    clearTimeout(this.imageTimer_)
    this.removed_ = true
  }

  async loadVisitorsCount() {
    const count = await VisitorModel.count(this.filterProp_ ? { staff_property_name: this.filterProp_.name, staff_property_value: this.filterValue_ } : null)
    this.visitorsCount_ = count
    this.pagesCount_ = Math.ceil(this.visitorsCount_ / this.maxShowItems_) || 1
    if (this.page_ > this.pagesCount_) { this.page_ = this.pagesCount_ }
    m.redraw()
  }

  async loadVisitors(page = 1) {
    if (this.pages_[page]) { return }
    if (this.searchMode_) { await this.onSearch(page); return }

    try {
      this.loading_ = true
      this.status_.clear()
      if (page === 1 || this.visitorsCount_ === 0) { await this.loadVisitorsCount() }

      const { id, name } = this.sortData

      this.pages_[page] = id
        ? await VisitorModel.loadSortedPage(page, SORTING_DIRECTIONS[id], name, this.maxShowItems_)
        : await VisitorModel.loadPage(page, this.maxShowItems_)

      this.loading_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff' }); return }
      this.status_.error = `Не удалось загрузить данные: ${err.message}`
      this.loading_ = false
      this.pages_[page] = []
      m.redraw()
    }

    this.updatePages()
  }

  async loadDirectories(directories) {
    const dirs = []
    for (const dir of directories) {
      try {
        dirs.push(await DirectoryModel.load(dir))
      } catch (err) {
        if (err.status !== 404) { throw err }
      }
    }
    return dirs
  }

  updatePages() {
    this.navPages_ = []
    if (this.pagesCount_ <= MAX_PAGES) {
      for (let i = 0; i < this.pagesCount_; ++i) {
        this.navPages_.push(i + 1)
      }
    } else if (this.page_ <= (MAX_PAGES - 1) / 2) {
      for (let i = 0; i < MAX_PAGES; ++i) {
        this.navPages_.push(i + 1)
      }
    } else if (this.page_ >= this.pagesCount_ - (MAX_PAGES - 1) / 2) {
      for (let i = 0; i < MAX_PAGES; ++i) {
        this.navPages_.push(i + this.pagesCount_ - MAX_PAGES + 1)
      }
    } else {
      for (let i = 0; i < MAX_PAGES; ++i) {
        this.navPages_.push(i + this.page_ - (MAX_PAGES - 1) / 2)
      }
    }
  }

  async loadUserProfiles() {
    for (const user of this.visitors_) {
      const profileUuids = user.access_profiles
      const profiles = profileUuids.map((uuid) => this.profiles_.find(profile => profile.uuid === uuid))
      await Promise.all(profiles.map((profile) => profile.loadUserAccessProfile(user.uuid)))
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
    if (this.loading_ || this.page_ <= 1) { return }
    --this.page_
    this.onPageSelected(this.page_)
  }

  onNextPage() {
    if (this.loading_ || this.page_ >= this.pagesCount_) { return }
    ++this.page_
    this.onPageSelected(this.page_)
  }

  async onPageSelected(page) {
    if (this.loading_) { return }

    this.page_ = page
    await this.loadVisitors(page)
    this.visitors_ = this.pages_[this.page_].slice(0)
    this.prev_ = []
    this.next_ = []
    if (this.page_ > 1) {
      await this.loadVisitors(this.page_ - 1)
      this.prev_ = this.pages_[this.page_ - 1].slice(0)
    }
    if (this.page_ < this.pagesCount_) {
      await this.loadVisitors(this.page_ + 1)
      this.next_ = this.pages_[this.page_ + 1].slice(0)
    }
    this.pageOffset_ = 0
    this.startIdx_ = (this.page_ - 1) * this.maxShowItems_ + 1

    if (!this.searchMode_) {
      sessionStorage.setItem('staff_list_page', this.page_.toString())
    }

    this.updatePages()
    await this.loadUserProfiles()
    m.redraw()
  }

  async onStartSearch() {
    this.status_.clear()
    this.visitors_ = []
    this.pages_ = []
    this.page_ = 1

    this.searchMode_ = !!this.search_.trim() || !!this.filterProp_ || this.filterProp2_
    if (!this.searchMode_) {
      await this.loadVisitors(1)
      this.visitors_ = this.pages_[1].slice(0) || []
      this.startIdx_ = 1
      this.pageOffset_ = 0
      return
    }

    this.loading_ = true
    const [surname, name] = this.search_.trim().split(' ')
    const search = {
      surname, name, filter: {}, direction: ''
    }
    if (this.filterProp_) {
      search.filter[this.filterProp_.name] = this.filterValue_
    }
    if (this.filterProp2_) {
      search.filter[this.filterProp2_.name] = this.filterValue2_
    }
    if (this.sortData.id) {
      search.direction = SORTING_DIRECTIONS[this.sortData.id]
    }
    if (this.sortData.name) {
      search.columnName = this.sortData.name
    }

    try {
      const res = await VisitorModel.multiSearch(search, this.maxShowItems_)
      this.visitors_ = res.visitors.slice(0)
      this.visitorsCount_ = res.count
      this.searchCursor_ = res.cursor
      this.pagesCount_ = Math.ceil(res.count / this.maxShowItems_) || 1
      this.pages_[1] = res.visitors
      this.startIdx_ = 1
      this.pageOffset_ = 0
      await this.loadVisitors(this.page_ + 1)
      await this.loadUserProfiles()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/visitors' }); return }
      this.status_.error = `Ошибка поиска: ${err.message}`
    }

    this.loading_ = false
    this.updatePages()
    m.redraw()

    if (this.needSearch_) { this.needSearch_ = false; this.onStartSearch() }
  }

  async onSearch(page) {
    const [surname, name] = this.search_.split(' ')
    const search = {
      surname,
      name,
      cursor: this.searchCursor_,
      filter: {},
      direction: ''
    }

    if (this.filterProp_) {
      search.filter[this.filterProp_.name] = this.filterValue_
    }
    if (this.filterProp2_) {
      search.filter[this.filterProp2_.name] = this.filterValue2_
    }
    if (this.directionId_) {
      search.direction = SORTING_DIRECTIONS[this.directionId_]
    }

    this.loading_ = true
    m.redraw()
    const res = await VisitorModel.multiSearch(search, this.maxShowItems_)
    this.pages_[page] = res.visitors
    this.searchCursor_ = res.cursor
    this.loading_ = false
    m.redraw()
  }

  async onTableScroll(event) {
    if (this.loading_) { return }

    if (event.deltaY > 0) {
      // Forward
      if (this.pageOffset_ === 0) {
        if (this.page_ === this.pagesCount_) { return }
        this.visitors_ = this.pages_[this.page_].slice(0)
        await this.loadVisitors(this.page_ + 1)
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
        await this.loadVisitors(this.page_)
        this.visitors_ = this.pages_[this.page_].slice(0)
        await this.loadVisitors(this.page_ + 1)
        this.next_ = this.pages_[this.page_ + 1].slice(0)
        this.pageOffset_ = 0
      }

      if (this.next_.length) {
        ++this.startIdx_
        ++this.pageOffset_
        this.prev_.push(this.visitors_.shift())
        this.visitors_.push(this.next_.shift())
      }
    } else {
      // Backward
      if (this.pageOffset_ === 0) {
        this.visitors_ = this.pages_[this.page_].slice(0)
        if (this.page_ < this.pagesCount_) {
          await this.loadVisitors(this.page_ + 1)
          this.next_ = this.pages_[this.page_ + 1].slice(0)
        } else {
          this.next_ = []
        }
        if (this.page_ === 1) { this.prev_ = []; return }
        await this.loadVisitors(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      } else if (this.pageOffset_ === -1 * this.maxShowItems_) {
        --this.page_
        this.pageOffset_ = 0
        await this.loadVisitors(this.page_)
        this.visitors_ = this.pages_[this.page_].slice(0)
        if (this.page_ === 1) { this.prev_ = []; return }
        await this.loadVisitors(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      }

      if (this.prev_.length) {
        --this.startIdx_
        --this.pageOffset_
        this.visitors_.unshift(this.prev_.pop())
        if (this.visitors_.length > this.maxShowItems_) { this.next_.unshift(this.visitors_.pop()) }
      }
    }

    if ((this.navPages_[0] > this.page_ - 3 && this.page_ > 3)
    || (this.navPages_[this.navPages_.length - 1] < this.page_ + 3 && this.page_ < this.pagesCount_ - 3)) {
      this.updatePages()
    }

    await this.loadUserProfiles()
    m.redraw()
  }

  getProfileName(profileUuids) {
    if (!profileUuids.length) { return m('span', 'не назначен') }
    const profilesString = profileUuids.map((uuid) => this.profiles_.find(profile => profile.uuid === uuid).name).join(', ')
    if (profilesString) { return m('span', profilesString) }
    return m('span', 'не существует')
  }

  getProfileAsHtml(profileUuids) {
    const profiles = profileUuids.map((uuid) => this.profiles_.find(profile => profile.uuid === uuid))

    return profiles.map((profile) => `<b>${profile.name}</b></br>с ${DateTime.fromMillis(+profile.from).toFormat('yyyy.LL.dd t')} - по ${profile.to === 'UNLIMITED' || !profile.to ? 'бессрочный' : DateTime.fromMillis(+profile.to).toFormat('yyyy.LL.dd t')}`).join('</br>')
  }

  onDeleteSelected() {
    let count = 0
    if (this.allChecked_) {
      count = this.visitorsCount_ - Object.keys(this.forceChecked).length
    } else {
      for (const page of this.pages_) {
        if (!page) { continue }
        count += page.reduce((acc, employee) => (employee.checked ? ++acc : acc), 0)
      }
    }
    if (!count) { return }

    this.deleteDialog_ = m(CustomDialog, {
      header: 'Удаление сотрудников',
      body: `Вы действительно хотите удалить ${count} посетителя(-ей)?`,
      confirmCb: () => { this.deleteSelected() },
      cancelCb: () => { this.deleteDialog_ = null },
    })
  }

  async deleteSelected() {
    this.status_.clear()
    this.loading_ = true

    let stopDelete_ = false

    this.deleteDialog_ = m(CustomDialog, {
      header: 'Удаление сотрудников',
      body: 'Не покидайте страницу',
      showCancelBtn: false,
      showCancelCross: false,
      confirmBtnText: 'Остановить',
      confirmCb: () => { stopDelete_ = true; this.deleteDialog_ = null }
    })

    try {
      if (this.allChecked_) {
        for (;;) {
          await this.onStartSearch()
          this.loading_ = true
          if (!(this.pages_[1].length - Object.keys(this.forceChecked).length) || stopDelete_) { break }
          for (const employee of this.pages_[1]) {
            if (this.removed_) { return }
            if (!this.forceChecked[employee.uuid]) {
              await employee.delete()
            }
            m.redraw()
          }
        }

        this.pages_ = []
        await this.onStartSearch()
        this.allChecked_ = false
      } else {
        for (let page = 1; page < this.pages_.length; ++page) {
          if (!this.pages_[page] || stopDelete_) { continue }
          for (const employee of this.pages_[page]) {
            if (this.removed_) { return }
            if (employee.checked) {
              await employee.delete()
              m.redraw()
            }
          }
        }
      }
      m.redraw()
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/visitor' }); return }
      this.status_.error = `Ошибка при удалении работника: ${err.message}`
      m.redraw()
    }

    this.loading_ = false
    this.deleteDialog_ = null
  }

  onExport() {
    const forceCheckedLength = Object.keys(this.forceChecked).length
    if (this.allChecked_ && !forceCheckedLength) {
      if (this.visitorsCount_ === 0) { return }

      if (this.searchMode_) {
        const [surname, name] = this.search_.trim().split(' ')
        const search = { surname, name, filter: {} }
        if (this.filterProp_) {
          search.filter[this.filterProp_.name] = this.filterValue_
        }
        if (this.filterProp2_) {
          search.filter[this.filterProp2_.name] = this.filterValue2_
        }
        m.route.set('/visitors/export', { search })
        return
      }
      m.route.set('/visitors/export')
      return
    }

    const visitors = []
    // Get list of selected visitors
    for (const page of this.pages_) {
      if (!page) { continue }
      for (const employee of page) {
        if (employee.checked) { visitors.push(employee.uuid) }
        if (forceCheckedLength) {
          if (!this.forceChecked[employee.uuid]) visitors.push(employee.uuid)
        }
      }
    }

    if (!visitors.length) { return }

    m.route.set('/visitors/export', { visitors_list: visitors })
  }

  onEdit() {
    const forceCheckedLength = Object.keys(this.forceChecked).length
    if (this.allChecked_ && !forceCheckedLength) {
      if (this.searchMode_) {
        const [surname, name] = this.search_.trim().split(' ')
        const search = { surname, name, filter: {} }
        if (this.filterProp_) {
          search.filter[this.filterProp_.name] = this.filterValue_
        }
        if (this.filterProp2_) {
          search.filter[this.filterProp2_.name] = this.filterValue2_
        }
        m.route.set('/visitors/editor', { search })
        return
      }

      m.route.set('/visitors/editor')
      return
    }

    const staff = []
    for (const page of this.pages_) {
      if (!page) { continue }
      for (const employee of page) {
        if (employee.checked) { staff.push(employee.uuid) }
        if (forceCheckedLength) {
          if (!this.forceChecked[employee.uuid]) staff.push(employee.uuid)
        }
      }
    }

    if (!staff.length) {
      return
    }

    if (staff.length === 1) { m.route.set(`/visitor/${staff[0]}`); return }

    m.route.set('/visitors/editor', { staff_list: staff })
  }

  createFloatingImage() {
    if (!this.floatingEmployee_) { return m('') }

    const position = 'fixed'
    let top, right, width, height
    const element = document.getElementById(`staff_cell_${this.floatingEmployee_.uuid}`)
    if (element) {
      const rect = element.getBoundingClientRect()
      const parentRect = element.parentNode.parentNode.getBoundingClientRect()
      width = parentRect.left - 38 >= 338 ? 338 : parentRect.left - 38
      right = `${window.innerWidth - parentRect.left}px`
      top = `${parentRect.top}px`
      if (rect.top + 268 > window.innerHeight) { top = `${parentRect.bottom - 240}px` }
      width = `${width}px`
      height = '240px'
    }
    return [
      m('.floating-image.border.p-2', {
        style: {
          position, top, right, width, height
        }
      }, m(FloatingImage, { employee: this.floatingEmployee_, skipAnimation: this.imageSkipAnimation_ }))
    ]
  }

  onEmployeeEnter(employee) {
    if (this.imageSkipAnimationTimer_) {
      clearTimeout(this.imageSkipAnimationTimer_)
      this.imageSkipAnimationTimer_ = null
      this.imageSkipAnimation_ = true
    }
    if (this.floatingEmployee_ === employee) { return }

    clearTimeout(this.imageTimer_)
    if (this.floatingEmployee_) {
      // Clear old photo
      this.onEmployeeLeave()
    }
    this.floatingEmployee_ = employee

    this.imageTimer_ = setTimeout(() => {
      this.drawFloating_ = true
      m.redraw()
    }, 0)
  }

  onEmployeeLeave() {
    this.imageSkipAnimationTimer_ = setTimeout(() => {
      this.imageSkipAnimationTimer_ = null
      this.imageSkipAnimation_ = false
    }, 300)

    clearTimeout(this.imageTimer_)
    this.imageTimer_ = null
    this.drawFloating_ = false
    if (!this.floatingEmployee_) { return }

    this.floatingEmployee_ = null
    m.redraw()
  }

  setColumnSorting({ name, display_name, setAttr }) {
    return {
      name,
      display_name,
      setAttr,
      class: `sort-by ${this.sortData.name === name && this.sortData.id
        ? `sort-by-${SORTING_DIRECTIONS[this.sortData.id].toLowerCase()}`
        : 'sort-by-desc sort-by-asc'}`,
      onclick_func: async () => {
        localStorage.setItem('sortName-visitor', name)

        if (name !== this.sortData.name) {
          this.sortData.name = name
          this.sortData.id = 1
          localStorage.setItem('sortId-visitor', this.sortData.id.toString())
          await this.onStartSearch(this.page_)
          return
        }

        this.sortData.name = name

        if (this.sortData.id === 2) {
          this.sortData.id = 0
        } else {
          ++this.sortData.id
        }
        localStorage.setItem('sortId-visitor', this.sortData.id.toString())

        await this.onStartSearch(this.page_)
      }
    }
  }

  setStyle4Table() {
    this._tableProps_ = [
      {
        name: 'checkbox',
        display_name: m('.custom-control.custom-checkbox',
          m('input.custom-control-input', {
            type: 'checkbox',
            id: 'staff_all_check',
            checked: this.allChecked_,
            onclick: () => {
              this.allChecked_ = !this.allChecked_
              Object.values(this.forceChecked).forEach((employee) => {
                employee.checked = this.allChecked_
              })
              this.forceChecked = {}
            }
          }), m('label.custom-control-label', { for: 'staff_all_check' }))
      },
      { name: '_idx', display_name: '#' },
      this.setColumnSorting({ name: 'full_name', display_name: 'ФИО' }),
      { name: 'access_profile', display_name: 'Профиль доступа' },
      { name: 'identifier_format', display_name: 'Тип' },
      this.setColumnSorting({ name: 'company', display_name: 'Компания', setAttr: { style: 'min-width: 110px' } }),
      { name: 'status', display_name: 'Статус' },
      this.setColumnSorting({ name: 'first_access', display_name: 'Первый проход', setAttr: { style: 'width: 155px' } }),
      this.setColumnSorting({ name: 'last_access', display_name: 'Последний проход', setAttr: { style: 'width: 180px' } }),
    ].concat(this.tableProps_.map(prop => ({ name: prop.name, display_name: prop.display_name })))

    this._tableProps_[0].setAttr = { width: '30' }
    this._tableProps_[1].setClass = 'text-right'
    this._tableProps_[1].setAttr = { width: '50' }
    this._tableProps_[2].setAttr = { style: 'min-width: 100px' }
    this._tableProps_[3].setAttr = {
      style: 'max-width: 200px; white-space: nowrap; text-overflow: ellipsis; overflow: hidden'
    }
  }

  setRow4Table(employee, idx) {
    const obj = { access_profile: {} }
    obj.checkbox = m('.custom-control.custom-checkbox', m('input.custom-control-input', {
      type: 'checkbox',
      id: `${employee.uuid}_check`,
      checked: this.forceChecked[employee.uuid] ? employee.checked : (employee.checked || this.allChecked_),
      onclick: () => {
        if (this.allChecked_ && !this.forceChecked[employee.uuid]) {
          this.forceChecked[employee.uuid] = employee
          employee.checked = false
        } else {
          delete this.forceChecked[employee.uuid]
          employee.checked = !employee.checked
        }
      }
    }), m('label.custom-control-label', { for: `${employee.uuid}_check` }))
    obj.uuid = employee.uuid
    obj._idx = idx
    obj.full_name = m(`a#staff_cell_${employee.uuid}`, {
      href: `/visitor/${employee.uuid}`,
      oncreate: m.route.link,
      onupdate: m.route.link,
      class: employee.banned ? 'text-danger' : ''
    }, employee.full_name)
    obj.access_profile.name = this.getProfileName(employee.access_profiles)
    obj.access_profile.setAttr = {
      'data-toggle': 'popover',
      'data-html': 'true',
      'data-content': this.getProfileAsHtml(employee.access_profiles),
      'data-trigger': 'hover',
    }

    obj.status = getVisitorStatusMap(true)[employee.status]
    obj.last_access = employee.last_access_date_string || ''
    obj.first_access = employee.first_access_date_string || ''

    this._tableProps_.forEach(prop => {
      if (!obj[prop.name]) {
        if (prop.name === 'identifier_format') {
          obj[prop.name] = IDENTIFIER_FORMAT_MAP[employee.getProperty(prop.name)]
        } else {
          obj[prop.name] = employee.getProperty(prop.name)
        }
      }
    })

    if (employee.deleted) {
      obj.class = 'table-danger'
    } else {
      obj.class = (this.forceChecked[employee.uuid] ? employee.checked : (employee.checked || this.allChecked_)) ? 'table-warning' : ''
    }

    obj.onclick_func = () => {
      if (this.allChecked_ && !this.forceChecked[employee.uuid]) {
        this.forceChecked[employee.uuid] = employee
        employee.checked = false
      } else {
        delete this.forceChecked[employee.uuid]
        employee.checked = !employee.checked
      }
    }
    obj.onmouseover_func = () => this.onEmployeeEnter(employee)
    obj.onmouseleave_func = () => this.onEmployeeLeave()
    return obj
  }

  createVisitorTable() {
    this.setStyle4Table()
    return m('div', { onwheel: event => { event.preventDefault(); this.onTableScroll(event); this.onEmployeeLeave() } }, [

      m(TableList, {
        data_title: this._tableProps_,
        data_rows: this.visitors_.map((employee, idx) => this.setRow4Table(employee, idx + this.startIdx_)),
        loading: this.loading_,
        button_group: [
          {
            class: '.btn-sm.btn-outline-success', icon: '.fa-plus', onclick_func: () => m.route.set('/visitor/add'), title: 'Добавить'
          },
          {
            class: '.btn-sm.btn-outline-danger', icon: '.fa-trash-alt', onclick_func: () => this.onDeleteSelected(), title: 'Удалить ',
          },
          {
            class: '.btn-sm.btn-outline-dark', icon: '.fa-edit', onclick_func: () => this.onEdit(), title: 'Редактировать'
          },
          {
            class: '.btn-sm.btn-outline-dark', icon: '.fa-download', onclick_func: () => this.onExport(), title: 'Экспортировать'
          },
        ],
        itemCounter: { text: 'Всего человек', counter: this.visitorsCount_ }
      }),
      !!this.drawFloating_ && !!this.floatingEmployee_ ? this.createFloatingImage() : ''
    ])
  }

  createNavbar() {
    return m('.navbar.bg-light.mb-4', [
      m('form.form-row.mt-2.flex-grow-1', {
        onsubmit: event => { event.preventDefault(); this.onStartSearch() }
      }, [
        m('.col-md-4', [
          m('input.form-control#fio_search_input.flex-grow-1.mb-2', {
            type: 'search',
            value: this.search_,
            placeholder: 'Поиск по фамилии и/или имени',
            oninput: m.withAttr('value', value => {
              this.search_ = value.split(' ').map(word => Util.capFirst(word)).join(' ')
              if (!this.loading_) { this.onStartSearch() } else { this.needSearch_ = true }
            })
          })
        ]),

        m('.col-sm-8', [
          m('select.custom-select.mr-2.mb-2.ml-1', {
            style: { width: '140px' },
            title: this.filterProp_ ? this.filterProp_.value_directory : '',
            value: this.filterProp_ ? this.filterProp_.name : '',
            oninput: m.withAttr('value', value => {
              if (!value) {
                if (this.filterProp2_) {
                  this.filterProp_ = this.filterProp2_
                  this.filterProp2_ = null
                  this.filterDirectory_ = this.filterDirectory2_
                  this.filterValue_ = this.filterValue2_
                } else { this.filterProp_ = null }
                if (!this.loading_) {
                  this.onStartSearch()
                }
                return
              }
              this.filterProp_ = this.filters_.find(filter => filter.name === value)
              this.filterDirectory_ = this.directories_.find(dir => dir.name === this.filterProp_.value_directory)
              this.filterValue_ = this.filterDirectory_.values[0]
              if (!this.loading_) { this.onStartSearch() }
            })
          }, [
            m('option', { value: '', selected: !!this.filterProp_ }, 'Без фильтра'),
            this.filters_.map(filter => m('option', {
              value: filter.name,
              selected: this.filterProp_ && this.filterProp_.name === filter.name,
              hidden: this.filterProp2_ && this.filterProp2_.name === filter.name
            }, filter.display_name)),
          ]),

          this.filterProp_
            ? m('select.custom-select.mr-2.mb-2', {
              style: { width: '140px' },
              title: this.filterValue_,
              value: this.filterValue_,
              oninput: m.withAttr('value', value => {
                this.filterValue_ = value
                if (!this.loading_) { this.onStartSearch() }
              })
            }, [
              m('option', { value: '', selected: this.filterValue_ === '' }, ''),
              this.filterDirectory_.values.map(dirValue => m('option', {
                value: dirValue,
                selected: this.filterValue_ === dirValue
              }, this.filterDirectory_.name === 'status' ? getVisitorStatusMap()[dirValue] : dirValue))
            ])
            : null,

          this.filterProp_
            ? m('select.custom-select.mr-2.mb-2.ml-1', {
              style: { width: '140px' },
              title: this.filterProp2_ ? this.filterProp2_.value_directory : '',
              value: this.filterProp2_ ? this.filterProp2_.name : '',
              oninput: m.withAttr('value', value => {
                if (!value) { this.filterProp2_ = null; if (!this.loading_) { this.onStartSearch() } return }
                this.filterProp2_ = this.filters_.find(filter => filter.name === value)
                this.filterDirectory2_ = this.directories_.find(dir => dir.name === this.filterProp2_.value_directory)
                this.filterValue2_ = this.filterDirectory2_.values[0]
                if (!this.loading_) { this.onStartSearch() }
              })
            }, [
              m('option', { value: '', selected: !!this.filterProp2_ }, 'Без фильтра'),
              this.filters_.map(filter => m('option', {
                value: filter.name,
                selected: this.filterProp2_ && this.filterProp2_.name === filter.name,
                hidden: this.filterProp_ && this.filterProp_.name === filter.name
              }, filter.display_name)),
            ]) : null,

          this.filterProp2_ && this.filterProp_
            ? m('select.custom-select.mr-2.mb-2', {
              style: { width: '140px' },
              title: this.filterValue2_,
              value: this.filterValue2_,
              oninput: m.withAttr('value', value => {
                this.filterValue2_ = value
                if (!this.loading_) { this.onStartSearch() }
              })
            }, [
              m('option', { value: '', selected: this.filterValue2_ === '' }, ''),
              this.filterDirectory2_.values.map(dirValue => m('option', {
                value: dirValue,
                selected: this.filterValue2_ === dirValue
              }, this.filterDirectory2_.name === 'status' ? getVisitorStatusMap()[dirValue] : dirValue))
            ])
            : null,

          this.search_ || this.filterProp_ || this.filterProp2_ || this.filterValue_ || this.filterValue2_
            ? m('button.btn.btn-outline-danger.mr-4.mb-2', {
              onclick: m.withAttr('', () => {
                this.search_ = ''
                this.filterProp_ = null
                this.filterValue_ = ''
                this.filterProp2_ = null
                this.filterValue2_ = ''
                if (!this.loading_) { this.onStartSearch() }
              }),
              disabled: false,
              title: 'Сбросить все фильтры'
            }, m('i.fa.fa-times'))
            : null
        ]),
      ]) // form
    ]) // navbar
  }

  view() {
    return m('staff_list', [
      m('#staff_list_status'),

      // Visitor search form
      this.createNavbar(),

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
            this.navPages_.map((page, idx) => {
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

      // Found staff table
      this.createVisitorTable(),
      this.deleteDialog_
    ]) // staff_list
  }
}

export default VisitorsList
