import m from 'mithril'
import genUuid from 'uuid/v1'
import jquery from 'jquery'

export default class DropdownInput {
  constructor() {
    console.log('DropdownInput this', this)
    this.values_ = []
    this.value_ = ''
    this.filtered_ = []
    this.onInputCb_ = () => {}
    this.required_ = false
    this.acceptNewValues_ = true
    this.id_ = genUuid()
    this.disabled_ = false
    this.inputId_ = genUuid()
    this.placeholder_ = ''

    this.filterDropdown_ = true
  }

  oninit(vnode) {
    this.inputId_ = vnode.attrs.input_id || genUuid()
    this.values_ = vnode.attrs.values || []
    this.value_ = vnode.attrs.current_value || ''
    this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})
    this.required_ = !!vnode.attrs.required
    this.acceptNewValues_ = !!vnode.attrs.accept_new_values
    this.disabled_ = vnode.attrs.disabled || false
    this.filterDropdown_ = vnode.attrs.filter_dropdown === undefined ? true : !!vnode.attrs.filter_dropdown
    this.placeholder_ = vnode.attrs.placeholder || ''
    if (this.value_ && this.filterDropdown_) {
      this.filtered_ = this.values_.filter(item => item.toString().indexOf(this.value_) !== -1)
    } else {
      this.filtered_ = this.values_
    }
  }

  oncreate() {
    jquery(`#${this.id_}`).on('shown.bs.dropdown', () => m.redraw())
    jquery(`#${this.id_}`).on('hidden.bs.dropdown', () => m.redraw())
    jquery(`#input_${this.id_}`).dropdown()
  }

  onupdate(vnode) {
    if (this.values_ !== vnode.attrs.values || ('disabled' in vnode.attrs && this.disabled_ !== vnode.attrs.disabled)) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  onInput(event) {
    const value = event.target.value
    this.filtered_ = []
    this.value_ = value
    event.target.classList.remove('is-invalid')

    if (value) {
      const lower = value.toLocaleLowerCase()
      this.filtered_ = this.values_.filter(item => item.toString().toLocaleLowerCase().indexOf(lower) !== -1)
      if (this.acceptNewValues_) {
        this.onInputCb_(value)
      } else if (this.filtered_.length && value === this.filtered_[0]) {
        this.onInputCb_(value)
      } else {
        event.target.classList.add('is-invalid')
      }
    } else {
      this.filtered_ = this.values_
      if (!this.required_) { this.onInputCb_('') }
    }
  }

  onItemSelected(item) {
    this.value_ = item
    if (this.filterDropdown_) {
      this.filtered_ = [item]
    }
    const element = document.getElementById(`input_${this.inputId_}`)
    if (element) { element.classList.remove('is-invalid') }
    this.onInputCb_(item)
  }

  view() {
    return m(`.dropdown.flex-grow-1#${this.id_}`, [
      m(`input.form-control#input_${this.inputId_}`, {
        type: 'text',
        autocomplete: 'off',
        'data-toggle': 'dropdown',
        'aria-expanded': 'false',
        disabled: this.disabled_,
        value: this.value_,
        required: this.required_,
        placeholder: this.placeholder_,
        oninput: event => this.onInput(event),
      }),
      m('.dropdown-menu.p-2', {
        style: { 'max-height': '250px', overflow: 'auto' }
      }, [
        this.filtered_.map(item => m('a.dropdown-item[href=#]', {
          onclick: event => { event.preventDefault(); this.onItemSelected(item) }
        }, item))
      ])
    ])
  }
}
