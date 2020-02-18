'use strict'
import m from 'mithril'
import StaffModel from '../../models/staff'
import AccessProfileModel from '../../models/access-profile'
import StaffPropertiesModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import Status from '../status'
import TableList from '../table-list'
import ConfirmDialog from '../confirm-dialog'
import StaffFloatingImage from './staff-floating-image'

const MAX_PAGES = 7

class StaffList {
  constructor() {
    this.profiles_ = []
    this.search_ = ''
    this.allChecked_ = false
    this.tableProps_ = []
    this.status_ = new Status()
    this.staff_ = []
    this.searchMode_ = false
    this.directories_ = []
    this.filters_ = []
    this.filterProp_ = null
    this.filterDirectory_ = null
    this.filterValue_ = ''

    this.pages_ = []
    this.prev_ = []
    this.next_ = []
    this.page_ = 1
    this.pagesCount_ = 0
    this.staffCount_ = 0
    this.loading_ = false
    this.searchCursor_ = 0
    this.startIdx_ = 1
    this.pageOffset_ = 0

    this.imageTimer_ = null
    this.floatingEmployee_ = null
    this.needSearch_ = false
    
    this.imageSkipAnimation_ = false
    this.imageSkipAnimationTimer_ = null

    this._tableProps_ = []
  }

  oncreate() {
    m.mount(document.getElementById('staff_list_status'), this.status_)
    document.getElementById('fio_search_input').focus()

    // Get previos watched page
    const page = sessionStorage.getItem('staff_list_page')
    if (page) { this.page_ = parseInt(page, 10) }
    else { this.page_ = 1 }

    if (Number.isNaN(this.page_) || this.page_ < 1) {
      this.page_ = 1
    }

    AccessProfileModel.loadAll()
      .then(profiles => {
        this.profiles_ = profiles
        return StaffPropertiesModel.loadAll()
      })
      .then(props => {
        this.tableProps_ = props.filter(prop => prop.show_in_search && !prop.default)
        this.filters_ = this.tableProps_.filter(prop => prop.type === "directory_entry")
        return this.loadDirectories(this.filters_.map(filter => filter.value_directory))
      })
      .then(directories => {
        this.directories_ = directories
        return this.onPageSelected(this.page_)
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/staff'}) }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    const e = document.getElementById('staff_list_confirm_dialog')
    if (e) { m.mount(e, null) }
    clearTimeout(this.imageTimer_)
  }

  async loadStaffCount() {
    const count = await StaffModel.count(this.filterProp_ ? { staff_property_name: this.filterProp_.name, staff_property_value: this.filterValue_ } : null)
    this.staffCount_ = count
    this.pagesCount_ = Math.ceil(this.staffCount_/StaffModel.PAGE_SIZE) || 1
    if (this.page_ > this.pagesCount_) { this.page_ = this.pagesCount_ }
    m.redraw()
  }

  async loadDirectories(directories) {
    const dirs = []
    for (let dir of directories) {
      dirs.push(await DirectoryModel.load(dir))
    }
    return dirs
  }

  async loadStaff(page = 1) {
    if (this.searchMode_) { return this.onSearch(page) }

    if (this.pages_[page]) { return }
    try {
      this.loading_ = true
      this.status_.clear()
      if (page === 1 || this.staffCount_ === 0) { await this.loadStaffCount() }

      this.pages_[page] = await StaffModel.loadPage(page)

      this.loading_ = false
      m.redraw()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/staff'}) }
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
    await this.loadStaff(page)
    if (this.page_ !== page) { await this.loadStaff(this.page_) }
    this.staff_ = this.pages_[this.page_].slice(0)
    this.prev_ = []
    this.next_ = []
    if (this.page_ > 1) {
      await this.loadStaff(this.page_ - 1)
      this.prev_ = this.pages_[this.page_ - 1].slice(0)
    }
    if (this.page_ < this.pagesCount_) {
      await this.loadStaff(this.page_ + 1)
      this.next_ = this.pages_[this.page_ + 1].slice(0)
    }
    this.pageOffset_ = 0
    this.startIdx_ = (this.page_ - 1)*StaffModel.PAGE_SIZE + 1

    if (!this.searchMode_) {
      sessionStorage.setItem('staff_list_page', this.page_.toString())
    }

    m.redraw()
  }

  async onStartSearch() {
    this.status_.clear()
    this.staff_ = []
    this.pages_ = []
    this.page_ = 1

    this.searchMode_ = !!this.search_.trim() || !!this.filterProp_

    if (!this.searchMode_) {
      await this.loadStaff(1)
      this.staff_ = this.pages_[1].slice(0) || []
      this.startIdx_ = 1
      this.pageOffset_ = 0
      return
    }

    this.loading_ = true
    const [surname, name] = this.search_.trim().split(' ')
    const search = {
      surname: surname,
      name: name
    }
    if (this.filterProp_) {
      search.filter = {
        staff_property_name: this.filterProp_.name,
        staff_property_value: this.filterValue_
      }
    }

    try {
      const res = await StaffModel.search(search)
      this.staff_ = res.staff.slice(0)
      this.staffCount_ = res.count
      this.searchCursor_ = res.cursor
      this.pagesCount_ = Math.ceil(res.count/StaffModel.PAGE_SIZE) || 1
      this.pages_[1] = res.staff
      this.startIdx_ = 1
      this.pageOffset_ = 0
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/staff' }) }
      this.status_.error = `Ошибка поиска: ${err.message}`
    }

    this.loading_ = false
    m.redraw()

    if (this.needSearch_) { this.needSearch_ = false; this.onStartSearch() }
  }

  async onSearch(page) {
    if (this.pages_[page]) {
      return
    }

    const [surname, name] = this.search_.split(' ')
    const search = {
      surname: surname,
      name: name,
      cursor: this.searchCursor_
    }

    if (this.filterProp_) {
      search.filter = {
        staff_property_name: this.filterProp_.name,
        staff_property_value: this.filterValue_
      }
    }

    this.loading_ = true
    m.redraw()
    const res = await StaffModel.search(search)
    this.pages_[page] = res.staff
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
        this.staff_ = this.pages_[this.page_].slice(0)
        await this.loadStaff(this.page_ + 1)
        this.next_ = this.pages_[this.page_ + 1].slice(0)
        if (this.page_ > 1) {
          this.prev_ = this.pages_[this.page_ - 1].slice(0)
        } else {
          this.prev_ = []
        }
      } else if (this.pageOffset_ === StaffModel.PAGE_SIZE) {
        if (this.page_ === this.pagesCount_) { return }
        this.prev_ = this.pages_[this.page_].slice(0)
        ++this.page_
        await this.loadStaff(this.page_)
        this.staff_ = this.pages_[this.page_].slice(0)
        await this.loadStaff(this.page_ + 1)
        this.next_ = this.pages_[this.page_ + 1].slice(0)
        this.pageOffset_ = 0
      }

      if (this.next_.length) {
        ++this.startIdx_
        ++this.pageOffset_
        this.prev_.push(this.staff_.shift())
        this.staff_.push(this.next_.shift())
      }
    } else {
      // Backward
      if (this.pageOffset_ === 0) {
        this.staff_ = this.pages_[this.page_].slice(0)
        if (this.page_ < this.pagesCount_) {
          await this.loadStaff(this.page_ + 1)
          this.next_ = this.pages_[this.page_ + 1].slice(0)
        } else {
          this.next_ = []
        }
        if (this.page_ === 1) { this.prev_ = []; return }
        await this.loadStaff(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      } else if (this.pageOffset_ === -1*StaffModel.PAGE_SIZE) {
        --this.page_
        this.pageOffset_ = 0
        await this.loadStaff(this.page_)
        this.staff_ = this.pages_[this.page_].slice(0)
        if (this.page_ == 1) { this.prev_ = []; return }
        await this.loadStaff(this.page_ - 1)
        this.prev_ = this.pages_[this.page_ - 1].slice(0)
      }

      if (this.prev_.length) {
        --this.startIdx_
        --this.pageOffset_
        this.staff_.unshift(this.prev_.pop())
        if (this.staff_.length > StaffModel.PAGE_SIZE) { this.next_.unshift(this.staff_.pop()) }
      }
    }

    m.redraw()
  }

  getProfileName(profileUuid) {
    if (!profileUuid) { return m('span', 'не назначен') }
    const found = this.profiles_.find(profile => { return profile.uuid === profileUuid })
    if (found) { return m('span.text-success', found.name) } else { return m('span.text-danger', 'не существует') }
  }

  onDeleteSelected() {
    const e = document.getElementById('staff_list_confirm_dialog')
    if (!e) { return }

    let count = 0
    if (this.allChecked_) { count = this.staffCount_ }
    else {
      for (let page of this.pages_) {
        if (!page) { continue }
        count += page.reduce((acc, employee) => employee.checked ? ++acc : acc, 0)
      }
    }
    if (!count) { return }

    m.mount(e, {
      view: () => {
        return m(ConfirmDialog, {
          id: 'del_staff_list',
          question: `Вы действительно хотите удалить ${count} сотрудника(ов)?`,
          on_confirm_cb: () => this.deleteSelected()
        })
      }
    })
  }

  async deleteSelected() {
    this.status_.clear()
    this.loading_ = true

    try {
      if (this.allChecked_) {
        for (;;) {
          await this.onStartSearch()
          this.loading_ = true
          if (!this.pages_[1].length) { break }
          for (let employee of this.pages_[1]) {
            await employee.delete()
            m.redraw()
          }
        }

        this.pages_ = []
        await this.onStartSearch()
        this.allChecked_ = false
      } else {
        for (let page = 1; page < this.pages_.length; ++page) {
          if (!this.pages_[page]) { continue }
          for (let employee of this.pages_[page]) {
            if (employee.checked) {
              await employee.delete()
              m.redraw()
            }
          }
        }
      }
      m.redraw()
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login', { redirect: '/staff' }) }
      this.status_.error = `Ошибка при удалении работника: ${err.message}`
      m.redraw()
    }

    this.loading_ = false
  }

  onExport() {
    if (this.allChecked_) {
      if (this.staffCount_ === 0) { return }

      if (this.searchMode_) {
        const [surname, name] = this.search_.trim().split(' ')
        const search = { surname, name }
        if (this.filterProp_) {
          search.filter = { staff_property_name: this.filterProp_.name, staff_property_value: this.filterValue_ }
        }
        return m.route.set('/staff/export', { search })
      } else { return m.route.set('/staff/export') }
    } else {
      const staff = []
      // Get list of selected staff
      for (let page of this.pages_) {
        if (!page) { continue }
        for (let employee of page) {
          if (employee.checked) { staff.push(employee.uuid) }
        }
      }

      if (!staff.length) { return }

      m.route.set('/staff/export', { staff_list: staff })
    }
  }

  createFloatingImage() {
    if (!this.floatingEmployee_) { return m('') }

    let position = 'fixed'
    let top
    let left
    let right
    let width
    let height
    const element = document.getElementById('staff_cell_' + this.floatingEmployee_.uuid)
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
      m('.floating-image.border.p-2', { style: { position, top, right , width, height} }, m(StaffFloatingImage, { employee: this.floatingEmployee_, skipAnimation: this.imageSkipAnimation_ }))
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

  setStyle4Table() {
    this._tableProps_ = [{name: 'checkbox', display_name: ''}, {name: 'full_name', display_name: 'ФИО'}, {name: 'access_profile', display_name: 'Профиль доступа'}].concat(this.tableProps_.map(prop => { return {name: prop.name, display_name: prop.display_name} }))
    this._tableProps_[1].setAttr = {width: '400'}
  }

  setRow4Table(employee) {
    let obj = {}
    obj.checkbox = m('.custom-control.custom-checkbox', m('input.custom-control-input', {
                type: 'checkbox',
                id: employee.uuid + '_check',
                checked: employee.checked || this.allChecked_,
                onclick: () => { employee.checked = !employee.checked }
              }), m('label.custom-control-label', { for: employee.uuid + '_check' }) )
    obj.uuid = employee.uuid
    obj.full_name = m('a',{href: '/employee/'+employee.uuid, oncreate: m.route.link}, employee.full_name)
    obj.Dolzhnost = employee.getProperty('Dolzhnost')
    obj.Otdel = employee.getProperty('Otdel')
    obj.access_profile = this.getProfileName(employee.access_profile)
    // this._tableProps_.forEach(prop => {
    //   if (prop.name == 'full_name') {
    //     obj[prop.name] = m('a',{href: '/employee/'+employee.uuid, oncreate: m.route.link}, employee[prop.name])
    //   } else {
    //     obj[prop.name] = employee[prop.name] || employee.getProperty(prop.name)
    //   }
    // })
    obj.onclick_func = () => { employee.checked = !employee.checked },
    obj.onmouseover_func = () => this.onEmployeeEnter(employee),
    obj.onmouseleave_func = () => this.onEmployeeLeave()
    return obj
  }

  createStaffTable() {
    this.setStyle4Table()
    // console.log(this._tableProps_)
    return m('div', { onwheel: event => { this.onTableScroll(event); event.preventDefault() } }, [

      m(TableList, {
        data_title: this._tableProps_,
        data_rows: this.staff_.map(employee => {return this.setRow4Table(employee) } ),
        button_group: [
          {class: '.btn-sm.btn-outline-success', icon: '.fa-plus', onclick_func: () => m.route.set('/employee/add')},
          {class: '.btn-sm.btn-outline-dark', icon: '.fa-download', onclick_func: () => this.onExport()},
          {class: '.btn-sm.btn-outline-danger', icon: '.fa-trash-alt', onclick_func: () => this.onDeleteSelected()}
        ]
      }),

      m('.form-inline.mb-2', [
        m('.form-group.mr-1', m('button.btn.btn-sm.btn-outline-success', { type: 'button', onclick: () => m.route.set('/employee/add') }, m('i.fa.fa-plus'))),
        m('.form-group.mr-1', m('button.btn.btn-sm.btn-outline-dark', { type: 'button', onclick: () => this.onExport() }, m('i.fa.fa-download'))),
        m('.form-group', m('button.btn.btn-sm.btn-outline-danger', { type: 'button', onclick: () => this.onDeleteSelected() }, m('i.fas.fa-trash-alt')))
      ]),
      m('table.table.table-hover.table-sm', [
        m('thead.thead-dark', m('tr', [
          m('th', m('.custom-control.custom-checkbox', m('input.custom-control-input', {
            type: 'checkbox',
            id: 'staff_all_check',
            checked: this.allChecked_,
            onclick: () => { this.allChecked_ = !this.allChecked_ }
          }), m('label.custom-control-label', { for: 'staff_all_check' }))),
          ['#', { display_name: 'ФИО' }, { display_name: 'Профиль доступа' }].concat(this.tableProps_).map((item, idx) => {
            if (idx === 0) { return m('th.text-right', { key: `thead_${idx}` }, item) }
            return m('th', { key: `thead_${idx}`, scope: 'col' }, item.display_name)
          })]
        )),
        m('tbody', [
          this.staff_.map((employee, idx) => {
            return m('tr', {
              key: `${employee.uuid}`,
              class: employee.deleted ? 'table-danger' : employee.checked || this.allChecked_ ? 'table-warning' : '',
              onclick: () => { employee.checked = !employee.checked },
              onmouseover: () => this.onEmployeeEnter(employee),
              onmouseleave: () => this.onEmployeeLeave()
              }, [
              m('td.align-middle', m('.custom-control.custom-checkbox', m('input.custom-control-input', {
                type: 'checkbox',
                id: employee.uuid + '_check',
                checked: employee.checked || this.allChecked_,
                onclick: () => { employee.checked = !employee.checked }
              }), m('label.custom-control-label', { for: employee.uuid + '_check' }))),
              m('td.align-middle.text-right', idx + this.startIdx_),
              m('td.position-relative',
                m('.h-100.align-middle#staff_cell_' + employee.uuid ,
                  m(`a[href=/employee/${employee.uuid}]`, { oncreate: m.route.link }, employee.full_name)),
                [
                // this.drawFloating_ && this.floatingEmployee_ === employee ? this.createFloatingImage() : ''
                ]),
              m('td.align-middle', this.getProfileName(employee.access_profile)),
              this.tableProps_.map(prop => {
                return m('td.align-middle', { key: prop.name }, employee.getProperty(prop.name))
              })
            ])
          }),
          this.loading_ ?
            m('tr', m('td.text-center', { colspan: 9 }, m('.spinner-border.spinner-border-sm'))) : null
        ]) // tbody
      ]), // table
      !!this.drawFloating_ && !!this.floatingEmployee_ ? this.createFloatingImage() : ''
    ])
  }

  createNavbar() {
    return m('.navbar.bg-light.mb-4', [
      m('form.form-row.mt-2.flex-grow-1', {
        onsubmit: event => { event.preventDefault(); this.onStartSearch() }
      }, [
        m('.col-md-5',[
          m('input.form-control#fio_search_input.flex-grow-1.mb-2', {
            type: 'search',
            value: this.search_,
            placeholder: 'Поиск по фамилии и/или имени',
            oninput: m.withAttr('value', value => {
              this.search_ = value
              if (!this.loading_) { this.onStartSearch() } else { this.needSearch_ = true }
            })
          })
        ]),

        // Filter select
        m('.col-sm-7', [
          m('select.custom-select.mr-2.mb-2', {
            style: { width: 'auto' },
            value: this.filterProp_ ? this.filterProp_.name : '',
            oninput: m.withAttr('value', value => {
              if (!value) { this.filterProp_ = null; if (!this.loading_) { this.onStartSearch() } return }
              this.filterProp_ = this.filters_.find(filter => filter.name === value)
              this.filterDirectory_ = this.directories_.find(dir => dir.name === this.filterProp_.value_directory)
              this.filterValue_ = this.filterDirectory_.values[0]
              if (!this.loading_) { this.onStartSearch() }
            })
          }, [
            m('option', { value: '', selected: !!this.filterProp_ }, 'Без фильтра'),
            this.filters_.map(filter => m('option', { value: filter.name, selected: this.filterProp_ && this.filterProp_.name === filter.name }, filter.display_name)),
          ]),

          this.filterProp_ ?
            m('select.custom-select.mr-2.mb-2', {
              style: { width: 'auto' },
              value: this.filterValue_,
              oninput: m.withAttr('value', value => {
                this.filterValue_ = value
                if (!this.loading_) { this.onStartSearch() }
              })
            }, [
              m('option', { value: '', selected: this.filterValue_ === '' }, ''),
              this.filterDirectory_.values.map(dirValue => {
                return m('option', { value: dirValue, selected: this.filterValue_ === dirValue }, dirValue)
              })
            ]) : null,

          this.loading_ ?
            m('button.btn.btn-outline-success.mb-2', {
              type: 'submit',
              id: 'search_button',
            }, m('.spinner-grow.spinner-grow-sm')) : [
              m('button.btn.btn-outline-success.mb-2.mr-4', {
                type: 'submit',
                id: 'search_button',
              }, m('i.fa.fa-search')),
              m('span.font-weight-bold.mb-2', { style: 'white-space: nowrap' }, 'Всего человек: ' + this.staffCount_)
            ]
        ]),
      ]) // form
    ]) // navbar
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

    return m('staff_list', [
      m('#staff_list_status'),

      // Staff search form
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
            pages.map(page => {
              let cls = ''
              if (page === this.page_ ||
                (this.pageOffset_ < 0 && page === this.page_ - 1 && !this.loading_) ||
                (this.pageOffset_ > 0 && page === this.page_ + 1 && !this.loading_)) {
                  cls = 'active'
              }
              if (this.searchMode_ && !this.pages_[page]) { cls += ' disabled' }
              return m('li.page-item', { class: cls, key: page }, m('a.page-link', {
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

      // Found staff table
      this.createStaffTable(),

      m('#staff_list_confirm_dialog')
    ]) // staff_list
  }
}

export default StaffList
