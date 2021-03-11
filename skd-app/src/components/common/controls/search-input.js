import m from 'mithril'
import genUuid from 'uuid/v1'
import BasicControl from './basic-control'
import StaffModel from '../../../models/staff'
import Util from '../../../utils/util'

class SearchInput extends BasicControl {
  constructor(props) {
    super(props)
    this.uuid_ = genUuid()

    this.searchState_ = {
      options: [],
      count: 0,
      isLoading: false
    }
  }

  oninit(vnode) {
    super.oninit(vnode)

    this.model_ = this.opt_.model
    this.model_prop_ = this.opt_.model_prop
    this.text_model_ = this.opt_.text_model || this.opt_.model || {}
    this.text_model_prop_ = this.opt_.text_model_prop || this.opt_.model_prop_
    this.placeholder_ = this.opt_.placeholder || ''
    this.disabled_ = this.opt_.disabled || false

    this.hideDropdown_ = this.opt_.hideDropdown || false

    this.oninput_ = this.opt_.oninput
    this.onsubmit_ = this.opt_.onsubmit
    this.onclick_ = this.opt_.onclick
    this.onclear_ = this.opt_.onclear
    this.customValidateFunc_ = this.opt_.customValidateFunc
    this.customSearchFunc_ = this.opt_.customSearchFunc

    this.options_ = this.opt_.options || []
    this.optionDisplayProp_ = this.opt_.optionDisplayProp
    this.optionValueProp_ = this.opt_.optionValueProp || 'uuid'
    this.maxOptionsInList_ = Math.abs(this.opt_.maxOptionsInList) || 15

    this.selectedStyleClass_ = this.opt_.selectedStyleClass || ''
    this.selectedStyle_ = this.opt_.selectedStyle || ''

    this.editableTextMode_ = this.opt_.editableTextMode || false
    this.isEditable_ = !this.editableTextMode_
    this.text_ = ''

    this.onFocusOut_ = e => {
      const relatedTarget = e.relatedTarget
      let isRelatedElem = false

      if (relatedTarget) {
        if (relatedTarget.id === `clear-slide-button-${this.uuid_}`) { isRelatedElem = true }
        if (relatedTarget.id === `edit-slide-button-${this.uuid_}`) { isRelatedElem = true }
        if (relatedTarget.classList[0] === 'dropdown-item') { isRelatedElem = true }
      }

      if (this.editableTextMode_ && this.isEditable_ && !isRelatedElem) {
        this.isEditable_ = false
        this.text_model_[this.text_model_prop_] = this.text_
        m.redraw()
      }
    }
  }

  oncreate() {
    super.oncreate()
    document.getElementById(`search_input_dropdown-${this.uuid_}`).addEventListener('focusout', this.onFocusOut_)
  }

  onremove() {
    document.getElementById(`search_input_dropdown-${this.uuid_}`).removeEventListener('focusout', this.onFocusOut_)
  }

  onupdate(vnode) {
    super.onupdate(vnode)
    const attrs = vnode.attrs

    if (this.model_ !== attrs.model) {
      this.model_ = attrs.model
    }
    if (this.model_prop_ !== attrs.model_prop) {
      this.model_prop_ = attrs.model_prop
    }
    if (attrs.text_model && this.text_model_ !== attrs.text_model) {
      this.text_model_ = attrs.text_model
    }
    if (attrs.text_model_prop && this.text_model_prop_ !== attrs.text_model_prop) {
      this.text_model_prop_ = attrs.text_model_prop
    }
    if (attrs.options && this.options_ !== attrs.options) {
      this.options_ = attrs.options
    }
    if (attrs.selectedStyleClass && this.selectedStyleClass_ !== attrs.selectedStyleClass) {
      this.selectedStyleClass_ = attrs.selectedStyleClass
    }
    if (attrs.selectedStyle && this.selectedStyle_ !== attrs.selectedStyle) {
      this.selectedStyle_ = attrs.selectedStyle
    }
    if (attrs.disabled && this.disabled_ !== attrs.disabled) {
      this.disabled_ = attrs.disabled
    }
    if (typeof attrs.hideDropdown === 'boolean' && this.hideDropdown_ !== attrs.hideDropdown) {
      this.hideDropdown_ = attrs.hideDropdown
    }
  }

  clear() {
    const searchState = this.searchState_

    this.text_model_[this.text_model_prop_] = ''
    this.model_[this.model_prop_] = ''
    searchState.options = []
    searchState.count = 0
    searchState.isLoading = false

    if (this.onclear_) {
      this.onclear_(searchState)
    }
    // document.getElementById(`search_text_input-${this.uuid_}`).focus()
  }

  setValidClass() {
    const input = document.getElementById(`search_text_input-${this.uuid_}`)
    const searchState = this.searchState_
    const text = this.text_model_[this.text_model_prop_]

    if (this.customValidateFunc_) {
      if (this.customValidateFunc_(searchState)) {
        input.classList.remove('is-invalid')
      } else {
        input.classList.add('is-invalid')
      }
    } else if (text && !searchState.options.length) {
      input.classList.add('is-invalid')
    } else {
      input.classList.remove('is-invalid')
    }
  }

  async onSearch() {
    const searchState = this.searchState_
    searchState.isLoading = true

    try {
      // custom search
      if (this.customSearchFunc_) {
        await this.customSearchFunc_(searchState)
        this.setValidClass()
        searchState.isLoading = false
        return
      }

      // default search
      const text = this.text_model_[this.text_model_prop_]
      const [surname, name] = text.trim().split(' ').map(word => Util.capFirst(word))
      const search = { surname, name }

      const res = await StaffModel.search(search, this.maxOptionsInList_)
      searchState.options = res.staff.slice(0)
      searchState.count = res.count

      this.setValidClass()
      searchState.isLoading = false
    } catch (err) {
      // TODO может обработать через ToasterMessage
      searchState.isLoading = false
    }
  }

  onInput(event) {
    if (this.editableTextMode_ && !this.isEditable_) { return }

    const value = event.target.value
    this.text_model_[this.text_model_prop_] = value
    if (this.oninput_) { this.oninput_(event) }
    if (value) {
      this.onSearch()
    } else {
      this.model_[this.model_prop_] = ''
    }
  }

  onOptionClick(event, option) {
    event.preventDefault()
    this.text_model_[this.text_model_prop_] = option[this.optionDisplayProp_]
    this.text_ = option[this.optionDisplayProp_]
    this.model_[this.model_prop_] = option[this.optionValueProp_]
    if (this.editableTextMode_) { this.isEditable_ = false }
    if (this.onclick_) { this.onclick_(event, option) }
  }

  onSubmit(event) {
    event.preventDefault()
    if (this.editableTextMode_ && !this.isEditable_) { return }
    if (this.onsubmit_) { this.onsubmit_(event) }
  }

  inputView() {
    const searchState = this.searchState_
    const value = this.model_[this.model_prop_]
    let style = ''

    if (this.editableTextMode_ && !value) { this.isEditable_ = true }
    if (value && this.selectedStyle_) {
      style = this.selectedStyle_
    }
    if (!this.isEditable_) {
      style += 'border-width: 0px; box-shadow: none;'
    }

    // console.log(this.text_model_[this.text_model_prop_], !this.isEditable_)

    return m('form.flex-grow-1.search-input-component', { onsubmit: this.onSubmit.bind(this) }, [
      m('.input-group', [
        m('.d-flex.align-items-center.justify-content-end.w-100', [
          m(`#search_input_dropdown-${this.uuid_}.flex-grow-1`, [
            m(`input.form-control.w-100${this.isEditable_ ? '' : '.hide-caret'}#search_text_input-${this.uuid_}`, {
              type: 'text',
              'aria-expanded': false,
              'data-toggle': 'dropdown',
              value: this.text_model_[this.text_model_prop_],
              placeholder: this.placeholder_,
              autocomplete: 'off',
              required: true,
              class: value ? this.selectedStyleClass_ : '',
              style,
              disabled: this.disabled_,
              oninput: this.onInput.bind(this),
            }),

            m(
              `.dropdown-menu.shadow#search_input_dropdown_menu-${this.uuid_}`,
              {
                type: 'button',
                style: (!this.hideDropdown_ && !!searchState.options.length && this.isEditable_) ? '' : 'display: none;'
              },
              [
                searchState.options.map((option, i) => m('a.dropdown-item[href=#]', {
                  key: `search-result-item-${i}-${this.uuid_}`,
                  onclick: (event) => this.onOptionClick.bind(this)(event, option),
                }, option[this.optionDisplayProp_])),

                searchState.count > this.maxOptionsInList_
                  ? m('a.dropdown-item.disabled[href=#].text-center', {
                    onclick: event => { event.preventDefault() }
                  }, '...')
                  : null,

                searchState.isLoading
                  ? m('a.dropdown-item.[href=#].text-center', {
                    onclick: event => event.preventDefault()
                  }, m('.spinner-border.spinner-border-sm.text-primary'))
                  : null
              ]
            )
          ]), // dropdown

          // edit buttom
          m(
            `.custom-slide-button.text-secondary.pr-3#edit-slide-button-${this.uuid_}`,
            {
              title: 'Редактировать',
              tabindex: 0,
              style: (this.editableTextMode_ && !this.isEditable_) ? '' : 'display: none;',
              onclick: () => {
                this.text_ = this.text_model_[this.text_model_prop_]
                this.isEditable_ = true
                // console.log(!this.hideDropdown_ && !!this.searchState_.options.length && this.isEditable_)
                // console.log(this.searchState_.options.length)
                document.getElementById(`search_text_input-${this.uuid_}`).focus()
              }
            },
            m('i.fas.fa-edit')
          ),

          // clear buttom
          m(
            `.custom-slide-button.text-secondary.pr-3#clear-slide-button-${this.uuid_}`,
            {
              style: (value && this.isEditable_) ? '' : 'display: none;',
              tabindex: 0,
              onclick: this.clear.bind(this),
            },
            m('i.fas.fa-times')
          ),
        ]),
      ]), // input-group
    ]) // form
  }
}

export default SearchInput
