import m from 'mithril'
import genUuid from 'uuid/v1'
import Localized from '../models/localiztion'
// import jquery from 'jquery'

export default class DISnew {
  constructor() {
    this.localized_ = new Localized()
    // property from parent component
    this.originalList_ = []
    this.listProperty_ = {
      value: 'val', title: 'title', segregation: 'segregation', disableSelect: 'disable'
    }
    this.originalTitleSegregation_ = []
    this.selectedValues_ = []
    this.selectedValuesMax_ = 0
    this.requiredSearch_ = false
    this.acceptNewValueSearch_ = true

    this.labels_ = { component: '', search: '' }

    // search
    this.searchValue_ = ''

    this.id_ = genUuid()
    this.optionsList_ = []
    this.optionsListFiltered_ = []
    this.funcMode_ = { multiselect: false, searchInput: false }
    this.onInputSelect_cb_ = () => {}
    this.onInputSearch_cb_ = () => {}

    this.maxHeightItems_ = 320
    this.maxShowItems_ = 10
    this.scroll_ = true

    // this.filterDropdown_ = true
    this.showDropdown = false
    this.closeDropDown = () => {
      if (this.showDropdown) {
        document.removeEventListener('click', this.closeDropDown)
        this.showDropdown = false
        m.redraw()
      }
    }
  }

  oninit(vnode) {
    this.originalList_ = vnode.attrs.options_list || []
    this.originalTitleSegregation_ = vnode.attrs.title_group || []

    this.listProperty_.value = vnode.attrs.val_cell || 'val'
    this.listProperty_.title = vnode.attrs.title_cell || 'title'
    this.listProperty_.segregation = vnode.attrs.segregate_cell || 'segregation'
    this.listProperty_.disableSelect = vnode.attrs.disable_cell || 'disable'

    this.searchValue_ = vnode.attrs.search_value || []
    this.selectedValues_ = vnode.attrs.current_value || []
    this.selectedValuesMax_ = vnode.attrs.max_values || 0
    this.requiredSearch_ = !!vnode.attrs.required
    this.acceptNewValueSearch_ = !!vnode.attrs.accept_new_values

    if (vnode.attrs.func_mode_ && vnode.attrs.func_mode_ !== 'default') {
      this.funcMode_.multiselect = vnode.attrs.func_mode_.indexOf('multiselect') !== -1
      this.funcMode_.searchInput = vnode.attrs.func_mode_.indexOf('searchInput') !== -1
    }

    this.labels_.component = vnode.attrs.input_label_ || ''
    this.labels_.search = vnode.attrs.search_label_ || this.localized_.globalLabelSearch

    this.onInputSelect_cb_ = vnode.attrs.on_input_select_cb || (() => {})
    this.onInputSearch_cb_ = vnode.attrs.on_input_search_cb || (() => {})

    this.setOptionsList()
    this.restartFilterValues()
  }

  onupdate(vnode) {
    if (this.originalList_ !== vnode.attrs.options_list) {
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

    if (vnode.attrs.val_cell && this.listProperty_.value !== vnode.attrs.val_cell) {
      this.listProperty_.value = vnode.attrs.val_cell
    }
    if (vnode.attrs.title_cell && this.listProperty_.title !== vnode.attrs.title_cell) {
      this.listProperty_.title = vnode.attrs.title_cell
    }
    if (vnode.attrs.segregate_cell && this.listProperty_.segregation !== vnode.attrs.segregate_cell) {
      this.listProperty_.segregation = vnode.attrs.segregate_cell
    }
    if (vnode.attrs.disable_cell && this.listProperty_.disableSelect !== vnode.attrs.disable_cell) {
      this.listProperty_.disableSelect = vnode.attrs.disable_cell
    }
    if (this.selectedValuesMax_ !== vnode.attrs.max_values) {
      this.selectedValuesMax_ = vnode.attrs.max_values
    }
  }

  setOptionsList(default_disable = false) {
    this.optionsList_ = this.originalList_.length > 0 ? this.originalList_.map(item => ({
      val: item[this.listProperty_.value] || item,
      title: item[this.listProperty_.title] || item,
      segregation: item[this.listProperty_.segregation] || 0,
      disable: !default_disable ? item[this.listProperty_.disableSelect] || false : true
    })) : []
  }

  restartFilterValues() {
    if (this.searchValue_ || this.selectedValues_.length > 0) {
      this.filterValues()
    } else {
      this.optionsListFiltered_ = this.optionsList_
    }
  }

  filterValues() {
    this.optionsListFiltered_ = this.optionsList_.filter(item => (item.title || '').indexOf(this.searchValue_) !== -1)
    this.optionsListFiltered_ = this.optionsListFiltered_.filter(item => (this.selectedValues_ || '').findIndex(it => it.title === item.title) === -1)
  }

  onInputSearch(value) {
    this.filtered_ = []
    this.searchValue_ = value
    if (value) {
      const lower = value.toLocaleLowerCase()
      this.filtered_ = this.optionsList_.filter(item => item.title.toLocaleLowerCase().indexOf(lower) !== -1)
      if (this.acceptNewValues_) {
        this.onInputSearch_cb_(value)
      } else if (this.filtered_.length && value === this.filtered_[0]) {
        this.onInputSearch_cb_(value)
      }
    } else {
      this.filtered_ = this.optionsList_
      if (!this.required_) { this.onInputSearch_cb_('') }
    }
    this.filterValues()
  }

  drawSearchInputRow() {
    return m('.px-4.py-2', [
      m('.input-group', [
        m('label.input-group-prepend.m-0', { for: '' }, m('span.input-group-text', this.localized_.globalLabelSearch)),
        m('input.form-control', {
          type: 'text',
          onclick: event => {
            event.stopPropagation()
          },
          oninput: m.withAttr('value', value => this.onInputSearch(value)),
        })
      ])
    ])
  }

  drawSegregate(id_section) {
    if (this.originalTitleSegregation_.length > 0) {
      if (id_section === 0) { return m('h6.dropdown-header.light-style', this.originalTitleSegregation_[id_section]) }
      return [m('.dropdown-divider.mb-0'), m('h6.dropdown-header.light-style', this.originalTitleSegregation_[id_section])]
    }
    return m('.dropdown-divider')
  }

  drawItemSingle(item, selected = false) {
    return m(`a[href=#].dropdown-item${selected ? '.selected' : ''}`, {
      onclick: event => {
        event.stopPropagation()
        event.preventDefault()
        if (selected) { this.selectedValues_.splice(0, 1) } else { this.selectedValues_[0] = item }
        this.onInputSelect_cb_(this.selectedValues_)
        this.filterValues()
      }
    }, m('span', { class: selected ? 'font-weight-bold' : '' }, item.title))
  }

  drawItemMulti(item, idx, selected = false) {
    return m(`.dropdown-item.multiselect${selected ? '.selected' : ''}`, {
      onclick: event => {
        event.stopPropagation()
        event.preventDefault()
        if (selected) { this.selectedValues_.splice(idx, 1) } else if (!item.disable) { this.selectedValues_.push(item) }
        this.onInputSelect_cb_(this.selectedValues_)
        if (this.selectedValuesMax_ !== 0 && this.selectedValues_.length >= this.selectedValuesMax_) this.setOptionsList(true)
        else this.setOptionsList()
        this.filterValues()
      }
    }, [
      m('.custom-control.custom-checkbox', [
        m('input.custom-control-input', {
          id: `${this.id_}checkbox${idx}`,
          name: `${this.id_}checkbox${idx}`,
          type: 'checkbox',
          checked: selected,
          disabled: item.disable && !selected
        }),
        m('label.custom-control-label', {
          class: selected ? 'font-weight-bold' : '',
          for: `${this.id_}checkbox${idx}`
        }, item.title)
      ])
    ])
  }

  view() {
    return m(`.dropdown.multifunc#dropdown${this.id_}`, [
      m('.input-group', {
        onclick: event => {
          event.stopPropagation()
          this.setOptionsList()
          this.restartFilterValues()
          for (const path of event.composedPath()) {
            if (path.classList && path.classList.contains('input-group')) {
              for (const child of path.children) {
                if (child.classList && child.classList.contains('dropdown-menu')) {
                  child.classList.toggle('show')
                  if (child.classList.contains('show')) {
                    document.addEventListener('click', this.closeDropDown)
                    this.showDropdown = true
                  } else {
                    document.removeEventListener('click', this.closeDropDown)
                    this.showDropdown = false
                  }
                  return
                }
              }
            }
          }
        }
      }, [
        this.labels_.component ? m('.input-group-prepend', m('.input-group-text', this.labels_.component)) : null,
        m('.form-control.overflow-hidden.text-nowrap', [
          this.selectedValues_.length > 0 ? this.selectedValues_.map((item, idx) => m('span.badge.badge-fullsize.badge-secondary.selected', { key: idx }, item.title)) : null,
          this.selectedValues_.length > 1 ? m('span.badge-more', m('span.badge.badge-fullsize.badge-secondary', '...')) : null
        ]),
        m('.input-group-append', m('.btn.btn-append.dropdown-toggle.dropdown-toggle-split')),
        m('.dropdown-menu.w-100', { class: this.showDropdown ? 'show' : '' }, [
          this.funcMode_.searchInput
            ? this.drawSearchInputRow()
            : null,

          this.funcMode_.searchInput && (this.optionsListFiltered_.length > 0 || this.selectedValues_.length > 0)
            ? m('.dropdown-divider.mb-0')
            : null,

          this.selectedValues_.length > 0 && this.funcMode_.multiselect
            ? this.selectedValues_.map((item, idx) => this.drawItemMulti(item, idx, true))
            : null,

          this.optionsListFiltered_.length > 0 && this.selectedValues_.length > 0
            ? m('.dropdown-divider.mb-0')
            : null,

          this.funcMode_.multiselect
            ? this.optionsListFiltered_.map((item, idx) => this.drawItemMulti(item, idx))
            : this.optionsListFiltered_.map((item, idx) => {
              const item_selected = (this.selectedValues_.length > 0 && this.selectedValues_[0].val === item.val)

              if ((idx === 0 && this.originalTitleSegregation_.length > 0)
                || (idx > 0 && this.optionsListFiltered_[idx].segregation !== this.optionsListFiltered_[idx - 1].segregation)) {
                return [this.drawSegregate(item.segregation), this.drawItemSingle(item, item_selected)]
              }
              return this.drawItemSingle(item, item_selected)
            })
        ])
      ])
    ])
  }
}
