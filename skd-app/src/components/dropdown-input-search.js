import m from 'mithril'
import genUuid from 'uuid/v1'
import jquery from 'jquery'
import Localized from '../models/localiztion'

export default class DropdownInputSearch {
  constructor() {
    this.localized_ = new Localized()
    this.originalList_ = []
    this.optionsList_ = []
    this.optPropVal_ = ''
    this.optPropTitle_ = ''
    this.optPropSegregation_ = ''
    this.titleGroup_ = []
    this.searchValue_ = ''
    this.filterDropdown_ = true
    this.filtered_ = []
    this.selectedValues_ = []
    this.funcMode_ = { multiselect: false, searchInput: false }
    this.required_ = false
    this.acceptNewValues_ = true
    this.id_ = genUuid()
    this.disabled = false

    this.inputLabel_ = ''
    this.searchLabel_ = ''

    this.maxHeightItems_ = 320
    this.maxShowItems_ = 10
    this.scroll_ = true

    this.onInputCb_ = () => {}
    this.onInputCb_2_ = () => {}

    this.list_name = null
  }

  oninit(vnode) {
    this.list_name = vnode.attrs.list_name || null
    this.optPropSegregation_ = vnode.attrs.segregate_cell || ''
    this.titleGroup_ = vnode.attrs.title_group || []

    this.optPropVal_ = vnode.attrs.val_cell || ''
    this.optPropTitle_ = vnode.attrs.title_cell || ''
    this.originalList_ = vnode.attrs.optionsList || []

    this.searchValue_ = vnode.attrs.search_value || []
    this.selectedValues_ = vnode.attrs.current_value || []

    this.required_ = !!vnode.attrs.required
    this.acceptNewValues_ = !!vnode.attrs.accept_new_values
    this.disabled_ = vnode.attrs.disabled || false
    this.filterDropdown_ = vnode.attrs.filter_dropdown === undefined ? true : !!vnode.attrs.filter_dropdown

    if (vnode.attrs.func_mode_ && vnode.attrs.func_mode_ !== 'default') {
      this.funcMode_.multiselect = vnode.attrs.func_mode_.indexOf('multiselect') !== -1
      this.funcMode_.searchInput = vnode.attrs.func_mode_.indexOf('searchInput') !== -1
    }

    this.inputLabel_ = vnode.attrs.input_label_ || ''
    this.searchLabel_ = vnode.attrs.search_label_ || this.localized_.globalLabelSearch

    // this.maxShowItems_ = this.onWindowResize()

    this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})
    this.onInputCb_2_ = vnode.attrs.on_input_cb_2 || (() => {})
  }

  oncreate() {
    this.updateDropdownView()

    jquery(`#${this.id_}`).on('shown.bs.dropdown', () => m.redraw())
    jquery(`#${this.id_}`).on('hidden.bs.dropdown', () => m.redraw())
    jquery(`#dropdown${this.id_} .dropdown-menu`).on('click', event => {
      event.stopPropagation()
    })
    jquery(`#toggleDD${this.id_}`).dropdown('toggle').on('click', () => {
      this.updateDropdownView()
    })
    jquery(`#inputToggleDD${this.id_}`).dropdown('toggle').on('click', () => {
      this.updateDropdownView()
    })
  }

  onupdate(vnode) {
    if (this.originalList_ !== vnode.attrs.optionsList) {
      this.originalList_ = vnode.attrs.optionsList
      this.setOptionsList()
      this.restartFilterValues()

      m.redraw()
    }

    if (this.optPropVal_ !== vnode.attrs.val_cell) {
      this.optPropVal_ = vnode.attrs.val_cell
    }

    if (this.optionsList_.length > 0) {
      const maxItems = this.onWindowResize()
      if (this.maxShowItems_ !== maxItems) {
        this.maxShowItems_ = maxItems
        if (this.optionsList_.length > this.maxShowItems_) {
          this.maxHeightItems_ = this.maxShowItems_ * 32
          this.scroll_ = true
        } else {
          this.scroll_ = false
        }
        m.redraw()
      }
    }

    if (this.optPropVal_ !== vnode.attrs.val_cell) {
      this.optPropVal_ = vnode.attrs.val_cell
    }

    if (vnode.attrs.current_value !== this.selectedValues_) {
      this.selectedValues_ = vnode.attrs.current_value
    }
  }

  updateDropdownView() {
    this.setOptionsList()
    this.restartFilterValues()

    if (this.optionsList_.length > 0) {
      const maxItems = this.onWindowResize()
      if (this.maxShowItems_ !== maxItems) {
        this.maxShowItems_ = maxItems
        if (this.optionsList_.length > this.maxShowItems_) {
          this.maxHeightItems_ = this.maxShowItems_ * 32
          this.scroll_ = true
        } else {
          this.scroll_ = false
        }
      }
    }
  }

  setOptionsList() {
    if (this.optPropVal_ && this.optPropTitle_) {
      this.optionsList_ = this.originalList_ ? this.originalList_.map(item => ({
        val: item[this.optPropVal_],
        title: item[this.optPropTitle_],
        segr: this.optPropSegregation_ ? item[this.optPropSegregation_] : 0
      })) : []
    } else {
      this.optionsList_ = this.originalList_ ? this.originalList_.map(item => ({ val: item, title: item, segr: 0 })) : []
    }
  }

  onWindowResize() {
    const winH = window.innerHeight
    let maxItems = 10

    if (winH >= 960) {
      maxItems = 20
    } else if (winH >= 760) {
      maxItems = 15
    } else if (winH >= 530) {
      maxItems = 10
    } else {
      maxItems = 7
    }
    if (this.funcMode_.searchInput) { --maxItems }
    if (this.funcMode_.multiselect) { --maxItems }

    return maxItems
  }

  onInput(value) {
    this.filtered_ = []
    this.searchValue_ = value
    if (value) {
      const lower = value.toLocaleLowerCase()
      this.filtered_ = this.optionsList_.filter(item => item.title.toLocaleLowerCase().indexOf(lower) !== -1)
      if (this.acceptNewValues_) {
        this.onInputCb_(value)
      } else if (this.filtered_.length && value === this.filtered_[0]) {
        this.onInputCb_(value)
      }
    } else {
      this.filtered_ = this.optionsList_
      if (!this.required_) { this.onInputCb_('') }
    }
    this.filterValues()
  }

  restartFilterValues() {
    if ((this.searchValue_ || this.selectedValues_.length > 0) && this.filterDropdown_) {
      this.filterValues()
    } else {
      this.filtered_ = this.optionsList_
    }
  }

  filterValues() {
    this.filtered_ = this.optionsList_.filter(item => (item.title || '').indexOf(this.searchValue_) !== -1)
    this.filtered_ = this.filtered_.filter(item => (this.selectedValues_ || '').findIndex(it => it.title === item.title) === -1)
  }

  drawSegregate(id_section) {
    if (this.titleGroup_.length > 0) {
      if (id_section === 0) { return m('h6.dropdown-header.light-style', this.titleGroup_[id_section]) }
      return [m('.dropdown-divider.mb-0'), m('h6.dropdown-header.light-style', this.titleGroup_[id_section])]
    }
    return m('.dropdown-divider')
  }

  drawItemSingle(item, selected = false) {
    return m(`a[href=#].dropdown-item${selected ? '.selected' : ''}`, {
      onclick: event => {
        event.preventDefault()
        if (selected) { this.selectedValues_.splice(0, 1) } else { this.selectedValues_[0] = item }
        this.onInputCb_2_(this.selectedValues_)
        this.filterValues()
      }
    }, m('span', { class: selected ? 'font-weight-bold' : '' }, item.title))
  }

  drawItemMulti(item, idx, selected = false) {
    return m(`.dropdown-item.multiselect${selected ? '.selected' : ''}`, {
      onclick: event => {
        event.preventDefault()
        if (selected) { this.selectedValues_.splice(idx, 1) } else { this.selectedValues_.push(item) }
        this.onInputCb_2_(this.selectedValues_)
        this.filterValues()
      }
    }, [
      m('.custom-control.custom-checkbox', [
        m('input.custom-control-input', {
          id: `${this.id_}checkbox${idx}`,
          name: `${this.id_}checkbox${idx}`,
          type: 'checkbox',
          checked: selected
        }),
        m('label.custom-control-label', {
          class: selected ? 'font-weight-bold' : '',
          for: `${this.id_}checkbox${idx}`
        }, item.title)
      ])
    ])
  }

  drawSearchInputRow() {
    return m('.px-4.py-2', [
      m('.input-group', [
        m('label.input-group-prepend.m-0', { for: '' }, m('span.input-group-text', this.localized_.globalLabelSearch)),
        m('input.form-control', {
          type: 'text',
          oninput: m.withAttr('value', value => this.onInput(value)),
        })
      ])
    ])
  }

  view() {
    const selected_values = (this.selectedValues_.length > 0 && this.funcMode_.multiselect)
      ? this.selectedValues_.map((val, idx) => this.drawItemMulti(val, idx, true))
      : null

    return m(`.dropdown.multifunc#dropdown${this.id_}`, [
      m('.btn-group.input-group.w-100', [

        this.inputLabel_ ? m('span.input-group-prepend.m-0', m('span.input-group-text', this.inputLabel_)) : null,
        m(`#inputToggleDD${this.id_}.form-control.overflow-hidden.text-nowrap`, { 'data-toggle': 'dropdown' }, [
          this.selectedValues_.length > 0 ? this.selectedValues_.map((val, idx) => m('span.badge.badge-fullsize.badge-secondary.selected', { key: idx }, val.title)) : null,
          this.selectedValues_.length > 1 ? m('span.badge-more', m('span.badge.badge-fullsize.badge-secondary', '...')) : null
        ]),
        m('.input-group-append', [
          m(`button#toggleDD${this.id_}.btn.btn-append.dropdown-toggle.dropdown-toggle-split`, {
            type: 'button',
            'data-toggle': 'dropdown'
          }),

          m('.dropdown-menu', { style: 'min-width: 100%; z-index: 1030;' }, [

            (this.funcMode_.searchInput) ? this.drawSearchInputRow() : null,
            (this.funcMode_.searchInput && (this.filtered_.length > 0 || this.selectedValues_.length > 0)) ? m('.dropdown-divider.mb-0') : null,

            m('div', { style: this.scroll_ ? `max-height: ${this.maxHeightItems_}px; overflow: hidden auto;` : '' }, [
              selected_values,
              (this.funcMode_.multiselect && selected_values) ? m('.dropdown-divider') : null,

              (!this.funcMode_.multiselect)
                ? this.filtered_.map((item, idx) => {
                  const item_selected = (this.selectedValues_.length > 0 && this.selectedValues_[0].value === item.val)
                  if ((idx === 0 && this.titleGroup_.length > 0) || (idx > 0 && this.filtered_[idx].segr !== this.filtered_[idx - 1].segr)) { return [this.drawSegregate(item.segr), this.drawItemSingle(item, item_selected)] }
                  return this.drawItemSingle(item, item_selected)
                })
                : this.filtered_.map((item, idx) => this.drawItemMulti(item, idx))
            ]),
            (this.funcMode_.multiselect && this.filtered_.length > 0) ? m('.dropdown-divider.mt-0') : null,
            (this.funcMode_.multiselect && (this.filtered_.length > 0 || this.selectedValues_.length > 0)) ? m('div.px-3',
              m('.row', [
                m('.col', m('button.btn.btn-outline-primary.btn-block', {
                  disabled: this.filtered_.length < 1 ? 'disable' : '',
                  onclick: event => {
                    event.preventDefault()
                    this.filtered_.forEach(item => { this.selectedValues_.push(item) })
                    this.onInputCb_2_(this.selectedValues_)
                    this.filterValues()
                  }
                }, this.localized_.globalButtonSelectAll)),
                m('.col', m('button.btn.btn-outline-primary.btn-block', {
                  disabled: this.selectedValues_.length < 1 ? 'disable' : '',
                  onclick: event => {
                    event.preventDefault()
                    this.selectedValues_ = []
                    this.onInputCb_2_(this.selectedValues_)
                    this.filterValues()
                  }
                }, this.localized_.globalButtonCancelAll)),
              ])) : null,
          ])
        ])
      ])
    ])
  }
}
