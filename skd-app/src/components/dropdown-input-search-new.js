import m from 'mithril'
import genUuid from 'uuid/v1'
// import jquery from 'jquery'

export default class DropdownInputSearch {
  constructor() {
    // property from parent component
    this.originalList_ = []
    this.originalListProperty_ = { value: 'val', title: 'title', segregation: 'segregation' }
    this.originalTitleSegregation_ = []
    this.selectedValues_ = []
    this.requiredSearch_ = false
    this.acceptNewValueSearch_ = true

    this.labels_ = { component: '', search: '' }

    // search
    this.searchValue_ = ''
    this.onInputSearch_cb = () => {}

    this.id_ = genUuid()
    this.optionsList_ = []
    this.optionsListFiltered_ = []
    this.funcMode_ = { multiselect: false, searchInput: false, disableSelect: false }
    this.onInputSelect_cb = () => {}

    this.maxHeightItems_ = 320
    this.maxShowItems_ = 10
    this.scroll_ = true

    // this.filterDropdown_ = true
  }

  oninit(vnode) {
    this.originalList_ = vnode.attrs.options_list || []
    console.log(vnode.attrs.options_list)

    // this.optPropSegregation_ = vnode.attrs.segregate_cell || ''
    this.originalListProperty_.segregation = vnode.attrs.segregate_cell || 'segregation'
    // this.optPropVal_ = vnode.attrs.val_cell || ''
    this.originalListProperty_.value = vnode.attrs.val_cell || 'val'
    // this.optPropTitle_ = vnode.attrs.title_cell || ''
    this.originalListProperty_.title = vnode.attrs.title_cell || 'title'

    this.searchValue_ = vnode.attrs.search_value || []
    this.selectedValues_ = vnode.attrs.current_value || []
    // this.required_ = !!vnode.attrs.required
    this.requiredSearch_ = !!vnode.attrs.required
    this.acceptNewValueSearch_ = !!vnode.attrs.accept_new_values

    // this.filterDropdown_ = vnode.attrs.filter_dropdown === undefined ? true : !!vnode.attrs.filter_dropdown
    if (vnode.attrs.func_mode_ && vnode.attrs.func_mode_ !== 'default') {
      this.funcMode_.multiselect = vnode.attrs.func_mode_.indexOf('multiselect') !== -1
      this.funcMode_.searchInput = vnode.attrs.func_mode_.indexOf('searchInput') !== -1
      this.funcMode_.disableSelect = vnode.attrs.func_mode_.indexOf('disableSelect') !== -1
    }

    // this.inputLabel_ = vnode.attrs.input_label_ || ''
    this.labels_.component = vnode.attrs.input_label_ || ''
    // this.searchLabel_ = vnode.attrs.search_label_ || 'Поиск'
    this.labels_.search = vnode.attrs.search_label_ || 'Поиск'
  }

  onupdate(vnode) {
    if (this.originalList_ !== vnode.attrs.options_list) {
      console.log(vnode.attrs.options_list)
      this.originalList_ = vnode.attrs.options_list
      this.setOptionsList()
      this.restartFilterValues()

      m.redraw()
    }

    // if (this.optionsListFiltered_.length > 0) {
    //   const maxItems = this.onWindowResize()
    //   if (this.maxShowItems_ !== maxItems) {
    //     this.maxShowItems_ = maxItems
    //     if (this.optionsListFiltered_.length > this.maxShowItems_) {
    //       this.maxHeightItems_ = this.maxShowItems_ * 32
    //       this.scroll_ = true
    //     } else {
    //       this.scroll_ = false
    //     }
    //     m.redraw()
    //   }
    // }

    if (this.originalListProperty_.segregation !== vnode.attrs.segregate_cell) {
      this.originalListProperty_.segregation = vnode.attrs.segregate_cell
    }
    if (this.originalListProperty_.value !== vnode.attrs.val_cell) {
      this.originalListProperty_.value = vnode.attrs.val_cell
    }
    if (this.originalListProperty_.title !== vnode.attrs.title_cell) {
      this.originalListProperty_.title = vnode.attrs.title_cell
    }
  }

  setOptionsList() {
    this.optionsList_ = this.originalList_.length > 0 ? this.originalList_.map(item => ({
      val: item[this.originalListProperty_.value] || item,
      title: item[this.originalListProperty_.title] || item,
      segregation: item[this.originalListProperty_.segregation] || 0
    })) : []
  }

  restartFilterValues() {
    if ((this.searchValue_ || this.selectedValues_.length > 0) && this.filterDropdown_) {
      this.filterValues()
    } else {
      this.filtered_ = this.optionsList_
    }
    console.log(this.filtered_)
  }

  filterValues() {
    this.filtered_ = this.optionsList_.filter(item => (item.title || '').indexOf(this.searchValue_) !== -1)
    this.filtered_ = this.filtered_.filter(item => (this.selectedValues_ || '').findIndex(it => it.title === item.title) === -1)
  }

  view() {
    return m(`.dropdown.multifunc#dropdown${this.id_}`, [
      m('.input-group', {
        onclick: () => {
          this.setOptionsList()
          this.restartFilterValues()
        }
      }, [
        this.labels_.component ? m('.input-group-prepend', m('.input-group-text', this.labels_.component)) : null,
        m('.form-control'),
        m('.input-group-append', m('.btn.btn-append.dropdown-toggle.dropdown-toggle-split')),
      ])
    ])
    // return m(`.dropdown.multifunc#dropdown${this.id_}`, [
    //   m('.btn-group.input-group.w-100', [
    //     this.labels_.component ? m('span.input-group-prepend', m('span.input-group-text', this.labels_.component)) : null,
    //     m(`#inputToggleDD${this.id_}.form-control.overflow-hidden.text-nowrap`, { 'data-toggle': 'dropdown' }, [
    //       this.selectedValues_.length > 0 ? this.selectedValues_.map((val, idx) => m('span.badge.badge-fullsize.badge-secondary.selected', { key: idx }, val.title)) : null,
    //       this.selectedValues_.length > 1 ? m('span.badge-more', m('span.badge.badge-fullsize.badge-secondary', '...')) : null
    //     ]),
    //   ])
    // ])
  }
}
