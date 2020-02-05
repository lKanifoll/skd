'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import jquery from 'jquery'

// this.funcMode - default, multiselect, searchInput

export default class DropdownInputSearch {
	constructor() {
		this.optVal_ = ''
		this.optTitle_ = ''
		this.optionsList_ = []
		this.searchValue_ = ''
		this.value_ = []
		this.filtered_ = []
		this.funcMode_ = 'default'
		this.required_ = false
		this.acceptNewValues_ = true
		this.id_ = genUuid()
		this.disabled = false

		this.inputLabel_ = ''
		this.searchLabel_ = ''

		this.onInputCb_ = () => {}
		this.onInputCb_2_ = () => {} //в процессе вспомню зачем хотел её добавить
	}

	oninit(vnode) {
		this.optVal_ = vnode.attrs.val_cell || ''
		this.optTitle_ = vnode.attrs.title_cell || ''
		if (this.optVal_ && this.optTitle_) {
			this.optionsList_ =  vnode.attrs.optionsList ? vnode.attrs.optionsList.map(item => {return {val: item[this.optVal_], title: item[this.optTitle_]}}) : []
		} else {
			this.optionsList_ = vnode.attrs.optionsList ? vnode.attrs.optionsList.map(item => {return {val: item, title: item}}) : []
		}

		this.searchValue_ = vnode.attrs.search_value || []
		this.value_ = vnode.attrs.current_value || []
		// this.funcMode_ = ['searchInput']
		this.funcMode_ = (vnode.attrs.func_mode_ && vnode.attrs.func_mode_ != 'default') ? vnode.attrs.func_mode_.split(', ') : 'default'
		this.required_ = !!vnode.attrs.required
		this.acceptNewValues_ = !!vnode.attrs.accept_new_values
		this.disabled_ = vnode.attrs.disabled || false
		this.filterDropdown_ = vnode.attrs.filter_dropdown == undefined ? true : !!vnode.attrs.filter_dropdown

		if (this.searchValue_ && this.filterDropdown_) {
			this.filterValues()
		} else {
		  this.filtered_ = this.optionsList_
		}

		this.inputLabel_ = vnode.attrs.input_label_ || ''
		this.searchLabel_ = vnode.attrs.search_label_ || 'Поиск'

		this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})
		this.onInputCb_2_ = vnode.attrs.on_input_cb_2 || (() => {})
	}

	oncreate() {
		jquery('#' + this.id_).on('shown.bs.dropdown', () => m.redraw())
		jquery('#' + this.id_).on('hidden.bs.dropdown', () => m.redraw())
		jquery('#dropdown' + this.id_ + ' .dropdown-menu').on('click', event => {
			event.stopPropagation()

		})
		// jquery('#dropdown' + this.id_ + '.dropdown').on('click', '.dropdown-item.multiselect', event => {
		// 	event.stopPropagation()

		// })
		// jquery('#dropdown' + this.id_).dropdown()
		jquery('#toggleDD' + this.id_).dropdown()
	}

	onupdate(vnode) {
		if (this.optionsList_ !== vnode.attrs.optionsList) {
			this.oninit(vnode)
			m.redraw()
		}
	}

	onInput(value) {
	    this.filtered_ = []
		this.searchValue_ = value // may be drop variable
	    if (value) {
	      const lower = value.toLocaleLowerCase()
	      this.filtered_ = this.optionsList_.filter(item => {item.title.toLocaleLowerCase().indexOf(lower) !== -1})
	      if (this.acceptNewValues_) {
	        this.onInputCb_(value)
	      } else if (this.filtered_.length && value === this.filtered_[0]) {
	        this.onInputCb_(value)
	      }
	    } else {
	      this.filtered_ = this.optionsList_
	      if (!this.required_) { this.onInputCb_('') }
	    }
	}

	filterValues() {
		this.filtered_ = this.optionsList_.filter(item => item.title.indexOf(this.searchValue_) !== -1)
		this.filtered_ = this.filtered_.filter(item => this.value_.findIndex(it => it.title == item.title) === -1)
	}

	drawItemSingl(value, title, idx, selected = false) {
		return m('a.dropdown-item[href=#]', {
			onclick: event => {
				event.preventDefault(); this.value_[0] = value;
			}
		}, m('span', {class: selected ? 'font-weight-bold' : ''}, title))
	}

	drawItemMulti(item, idx, selected = false) {
		return m('.dropdown-item.multiselect', {
				onclick: event => {
					event.preventDefault()
					selected ? this.value_.splice(idx, 1) : this.value_.push(item)
					this.onInputCb_2_(this.value_)
					this.filterValues()
				}
			}, [
				m('.custom-control.custom-checkbox', [
					m('input.custom-control-input', {
						id: this.id_ + 'checkbox' + idx,
						name: this.id_ + 'checkbox' + idx,
						type: 'checkbox',
						checked: selected
					}),
					m('label.custom-control-label',{
						class: selected ? 'font-weight-bold' : '',
						for: this.id_ + 'checkbox' + idx
					}, item.title)
				])
			])
	}

	view() {
		return m('.dropdown.multifunc#dropdown' + this.id_, [
			m('.btn-group.input-group.w-100', [

				this.inputLabel_ ? m('span.input-group-prepend.m-0', m('span.input-group-text', this.inputLabel_)) : null,
				m('.form-control.overflow-hidden.text-nowrap', [
					this.value_.length > 0 ? this.value_.map(val => m('span.badge.badge-fullsize.badge-secondary.selected', val.title)) : null,
					this.value_.length > 1 ?m('span.badge-more', m('span.badge.badge-fullsize.badge-secondary','...')) : null
				]),
				m('button#toggleDD' + this.id_ + '.input-group-append.btn.btn-append.dropdown-toggle.dropdown-toggle-split', {
					type: 'button',
					'data-toggle': 'dropdown'
				}),

				m('.dropdown-menu.dropdown-menu-right.w-100',[

					this.funcMode_.indexOf('searchInput') != -1 ? m('.px-4.py-2', [
						m('.input-group', [
							m('label.input-group-prepend.m-0', {for: ''}, m('span.input-group-text', 'Поиск')),
							m('input.form-control', {
								type: 'text',
        						oninput: m.withAttr('value', value => this.onInput(value)),
							})
						])
					]) : null,
					
					m('.dropdown-divider'),

					this.value_.length > 0 ?
						this.funcMode_.indexOf('multiselect') == -1 ?
							this.value_.map((val, idx) => this.drawItemSingl(val, idx, true)) :
							this.value_.map((val, idx) => this.drawItemMulti(val, idx, true))
					: null,

					this.funcMode_.indexOf('multiselect') == -1 ?
						this.filtered_.map((item, idx) => this.drawItemSingl(item, idx)) :
						this.filtered_.map((item, idx) => this.drawItemMulti(item, idx))
				])
			])
		])
	}
}