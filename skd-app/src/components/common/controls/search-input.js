import m from 'mithril'
import genUuid from 'uuid/v1'
import notification from '../../../services/notification'
import BasicControl from './basic-control'
import StaffModel from '../../../models/staff'
import CustomDropdown from '../custom-dropdown'
import Util from '../../../utils/util'

/**
 * Текстовый input для поиска. Результат представлен в выпадающем dropdown списком (можно отключить).
 * Возвращает выбранное из списка значение и введенный текст. По умолчанию ищет сотрудников StaffModel.search()
 * Есть режим работы editableTextMode в котором input замаскирован под текст с возможностью включить редактирование.
 *
 * Состояние поиска хранится во внутреннем объекте searchState_ =
 *  {
 *     options: [],
 *     count: 0,
 *     isLoading: false
 *  }
 * options - опции, отображаемые в dropdown. Ожидается массив объектов
 * count - суммарное число результатов поиска. Нужно для отображения многоточия в dropdown.
 * isLoading - находится ли поиск в процессе работы. Нужен для отображения лоадера.
 * Доступ к этому объекту можно получить из параметров колбэков customSearchFunc, customValidateFunc, onclear, oninput.
 * Также можно получить доступ к свойству options этого объекта через параметр options.
 *
 * @class SearchInput
 * @extends BasicControl
 * @alias SearchInput
 */
class SearchInput extends BasicControl {
  /**
   * @typedef SearchInput.Options
   * @type {object}
   * @property {string} name                            - Имя поля ввода. Можно передать иконку.
   * @property {object} model                           - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается выбранная из dropdown опция
   * @property {string} model_prop                      - Имя свойства model, в которое будет записана выбранная опция
   * @property {object} text_model                      - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается вводимый текст. Если не указана, пишет в searchState_.text
   * @property {string} text_model_prop                 - Имя свойства text_model, в которое будет записан введенный текст. Если не указана, используется 'text'. пустое значение не тестировалось
   * @property {string} [placeholder='']                - текст, отображаемый в пустом поле ввоода
   * @property {boolean} [disabled=false]               - доступен ли input для ввода.
   * @property {boolean} [hideDropdown=false]           - не отображать dropdown
   * @property {boolean} [isDropdownOpenByClick=false]  - открывать ли дропдаун при клике по инпуту
   *
   * @property {array} [options=[]]                     - опции, отображаемые в dropdown. Ожидается массив объектов. Свойство внутреннего объекта searchState_. Сделал доступ извне на всякий случай
   * @property {string} [optionDisplayProp='full_name'] - имя свойства объекта, принадлежащего массиву опций, по которому берется значение для отображения в dropdown
   * @property {string} [optionValueProp='uuid']        - имя свойства объекта, принадлежащего массиву опций, по которому берется значение для записи в model[model_prop]
   * @property {number} [maxOptionsInList=15]           - максимальное число отображаемых опций. Если опций больше - добавляется троеточие
   *
   * @property {string} selectedStyleClass              - css класс когда опция выбрана. без точки
   * @property {string} selectedStyle                   - css стиль когда опция выбрана. строкой через ;
   * @property {string} css_class                       - css class to apply on top wrapper div
   *
   * @property {boolean} [editableTextMode=false]       - режим работы, при котором, если model[model_prop] не пустое, инпут отображается как текст, который можно редактировать по нажатию на специальную всплывающую кнопку. Если новое значение не было выбрано и фокус был сменен, то вернется старый текст.
   *
   * @property {function} oninput                       - колбэк события oninput, вызывается после введения нового текстаи перед поисковым запросом. Имеет параметры event и searchState_
   * @property {function} onsubmit                      - колбэк события onsubmit. Имеет единственный параметр event. Не тестировался
   * @property {function} onclick                       - колбэк события onclick по опции. Вызывается после присвоения новых значений. Имеет параметр event и option - объект выбаной опции из searchState_.options
   * @property {function} onInputClick                  - колбэк события onclick по полю ввода. Вызывается после присвоения новых значений. Имеет параметры event и searchState_ - внутренний объект состояния поиска.
   * @property {function} onclear                       - колбэк события очистки значений model[model_prop], text_model[text_model_prop] и searchState_. Вызывается после очистки. Имеет параметр searchState внутренний объект состояния поиска, куда можно что-нибудь записать.
   * @property {function} onfocus                       - колбэк события фокусировки на инпут. Имеет параметры event и searchState_ - внутренний объект состояния поиска.
   * @property {function} customValidateFunc            - колбэк для кастомизации условий присвоения и снятия css класса is-invalid. Имеет параметры input - DOM элемент инпута - и searchState_ - внутренний объект состояния поиска. В случае если customValidateFunc truthy, то условие по умолчанию (is-invalid когда текст введен, а options.length нет) не проверяется
   * @property {function} customSearchFunc              - колбэк для кастомизации поиска. Имеет параметр searchState_ - внутренний объект состояния поиска. По умолчанию StaffModel.search()
   */
  constructor(props) {
    super(props)
    this.uuid_ = genUuid()

    this.searchState_ = {
      options: [],
      count: 0,
      isLoading: false,
      text: ''
    }

    this.oldState_ = {
      textFull: '',
      textPart: ''
    }
    this.showDropdown_ = false
  }

  oninit(vnode) {
    super.oninit(vnode)

    // TODO добавить поле required
    // TODO добавить флаг нескрываемой кнопки редакции текста
    this.name_ = this.opt_.name
    this.model_ = this.opt_.model
    this.model_prop_ = this.opt_.model_prop
    this.text_model_ = this.opt_.text_model || this.searchState_ || {}
    this.text_model_prop_ = this.opt_.text_model_prop || 'text'
    this.placeholder_ = this.opt_.placeholder || ''
    this.disabled_ = this.opt_.disabled || false
    this.hideDropdown_ = this.opt_.hideDropdown || false
    this.isDropdownOpenByInputClick_ = this.opt_.isDropdownOpenByClick || false

    this.oninput_ = this.opt_.oninput
    this.onsubmit_ = this.opt_.onsubmit
    this.onclick_ = this.opt_.onclick
    this.onInputClick_ = this.opt_.onInputClick
    this.onclear_ = this.opt_.onclear
    this.onfocus_ = this.opt_.onfocus
    this.customValidateFunc_ = this.opt_.customValidateFunc
    this.customSearchFunc_ = this.opt_.customSearchFunc

    this.searchState_.options = this.opt_.options || []
    this.optionDisplayProp_ = this.opt_.optionDisplayProp || 'full_name'
    this.optionValueProp_ = this.opt_.optionValueProp || 'uuid'
    this.maxOptionsInList_ = Math.abs(this.opt_.maxOptionsInList) || 15

    this.selectedStyleClass_ = this.opt_.selectedStyleClass || ''
    this.selectedStyle_ = this.opt_.selectedStyle || ''

    this.editableTextMode_ = this.opt_.editableTextMode || false
    this.isEditable_ = !this.editableTextMode_

    this.handleFocusOut_ = e => { this.onFocusOut(e) }
    this.handleKeyPress_ = e => { this.onKeyPress(e) }
  }

  onFocusOut(e) {
    const relatedTarget = e.relatedTarget
    let isRelatedElem = false

    if (relatedTarget) {
      if (relatedTarget.id === `clear-slide-button-${this.uuid_}`) { isRelatedElem = true }
      if (relatedTarget.id === `edit-slide-button-${this.uuid_}`) { isRelatedElem = true }
      if (relatedTarget.classList[0] === 'dropdown-item') { isRelatedElem = true }
    }

    if (this.editableTextMode_ && this.isEditable_ && !isRelatedElem) {
      const oldState = this.oldState_
      const text = this.text_model_[this.text_model_prop_]

      if (text !== oldState.textFull && !!this.model_[this.model_prop_]) {
        oldState.textPart = text
        this.text_model_[this.text_model_prop_] = oldState.textFull
      }
      this.isEditable_ = false
      this.onCloseDropdown()
      m.redraw()
    }
  }

  onKeyPress(e) {
    const isArrDownPressed = e.key === 'ArrowDown' || e.keyCode === 40

    if (isArrDownPressed && !this.showDropdown_ && this.searchState_.options.length) {
      this.onOpenDropDown()
      m.redraw()
    }
  }

  onInputClick(e) {
    if (this.onInputClick_) { this.onInputClick_(e, this.searchState_) }
    if (this.isDropdownOpenByInputClick_) { this.onOpenDropDown() }
  }

  oncreate() {
    super.oncreate()
    document.getElementById(`search_input_dropdown-${this.uuid_}`).addEventListener('focusout', this.handleFocusOut_)
    document.getElementById(`search_text_input-${this.uuid_}`).addEventListener('keydown', this.handleKeyPress_)
  }

  onbeforeremove() {
    document.getElementById(`search_input_dropdown-${this.uuid_}`).removeEventListener('focusout', this.handleFocusOut_)
    document.getElementById(`search_text_input-${this.uuid_}`).removeEventListener('keydown', this.handleKeyPress_)
  }

  onupdate(vnode) {
    super.onupdate(vnode)
    const attrs = vnode.attrs

    if (this.model_ !== attrs.model) {
      this.model_ = attrs.model
      m.redraw()
    }
    if (this.model_prop_ !== attrs.model_prop) {
      this.model_prop_ = attrs.model_prop
      m.redraw()
    }
    if (attrs.name && this.name_ !== attrs.name) {
      this.name_ = attrs.name
      m.redraw()
    }
    if (attrs.text_model && this.text_model_ !== attrs.text_model) {
      this.text_model_ = attrs.text_model
      m.redraw()
    }
    if (attrs.text_model_prop && this.text_model_prop_ !== attrs.text_model_prop) {
      this.text_model_prop_ = attrs.text_model_prop
      m.redraw()
    }
    if (attrs.options && this.searchState_.options !== attrs.options) {
      this.searchState_.options = attrs.options
      m.redraw()
    }
    if (attrs.selectedStyleClass && this.selectedStyleClass_ !== attrs.selectedStyleClass) {
      this.selectedStyleClass_ = attrs.selectedStyleClass
      m.redraw()
    }
    if (attrs.selectedStyle && this.selectedStyle_ !== attrs.selectedStyle) {
      this.selectedStyle_ = attrs.selectedStyle
      m.redraw()
    }
    if (attrs.disabled && this.disabled_ !== attrs.disabled) {
      this.disabled_ = attrs.disabled
      m.redraw()
    }
    if (typeof attrs.hideDropdown === 'boolean' && this.hideDropdown_ !== attrs.hideDropdown) {
      this.hideDropdown_ = attrs.hideDropdown
      if (this.hideDropdown_) { this.onCloseDropdown() }
      m.redraw()
    }
    this.oninput_ = attrs.oninput
    this.onsubmit_ = attrs.onsubmit
    this.onclick_ = attrs.onclick
    this.onInputClick_ = attrs.onInputClick
    this.onclear_ = attrs.onclear
    this.onfocus_ = attrs.onfocus
    this.customValidateFunc_ = attrs.customValidateFunc
    this.customSearchFunc_ = attrs.customSearchFunc
  }

  /** Очистка model_[this.model_prop_], text_model_[this.text_model_prop_], this.searchState_ */
  clear() {
    const searchState = this.searchState_
    const oldState = this.oldState_

    this.text_model_[this.text_model_prop_] = ''
    this.model_[this.model_prop_] = ''
    searchState.options = []
    searchState.count = 0
    searchState.isLoading = false
    oldState.textFull = ''
    oldState.textPart = ''

    this.onCloseDropdown()
    if (this.onclear_) { this.onclear_(searchState) }
  }

  setValidClass() {
    const input = document.getElementById(`search_text_input-${this.uuid_}`)
    const searchState = this.searchState_
    const text = this.text_model_[this.text_model_prop_]

    if (this.customValidateFunc_) {
      if (this.customValidateFunc_(input, searchState)) {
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
      searchState.isLoading = false
      this.onCloseDropdown()
      notification.addError({ header: this.localized_.controlSearchError, body: err })
    }
  }

  async onInput(event) {
    const value = event.target.value
    const searchState = this.searchState_

    if (this.editableTextMode_ && !this.isEditable_) { return }

    this.text_model_[this.text_model_prop_] = value
    if (value) {
      await this.onSearch()
      if (searchState.options.length) {
        this.onOpenDropDown()
      } else {
        this.onCloseDropdown()
      }
    } else if (!this.editableTextMode_) {
      this.clear()
    }
    if (this.oninput_) { this.oninput_(event, searchState) }
  }

  onOptionClick(event, option) {
    event.preventDefault()
    const oldState = this.oldState_
    const searchState = this.searchState_

    this.text_model_[this.text_model_prop_] = option[this.optionDisplayProp_]
    oldState.textFull = option[this.optionDisplayProp_]
    oldState.textPart = ''
    searchState.isLoading = false
    this.model_[this.model_prop_] = option[this.optionValueProp_]
    if (this.editableTextMode_) { this.isEditable_ = false }
    this.onCloseDropdown()
    if (this.onclick_) { this.onclick_(event, option) }
  }

  onSubmit(event) {
    event.preventDefault()
    if (this.editableTextMode_ && !this.isEditable_) { return }
    if (this.onsubmit_) { this.onsubmit_(event) }
    this.onCloseDropdown()
  }

  onEdit() {
    const oldState = this.oldState_
    const input = document.getElementById(`search_text_input-${this.uuid_}`)

    oldState.textFull = this.text_model_[this.text_model_prop_]
    this.isEditable_ = true
    if (oldState.textPart) { this.text_model_[this.text_model_prop_] = oldState.textPart }
    input.select()
  }

  onOpenDropDown() {
    this.showDropdown_ = true
  }

  onCloseDropdown() {
    this.showDropdown_ = false
  }

  inputView() {
    const searchState = this.searchState_
    const value = this.model_[this.model_prop_]
    const text = this.text_model_[this.text_model_prop_]
    let style = this.name_ ? 'border-radius: 0 .25rem .25rem 0;' : 'border-radius: .25rem;'

    if (this.editableTextMode_ && !value) { this.isEditable_ = true }
    if (value && this.selectedStyle_) {
      style += this.selectedStyle_
    }
    if (!this.isEditable_) {
      style += 'border-width: 0px; box-shadow: none;'
    }

    return m('form.flex-grow-1.search-input-component', { onsubmit: this.onSubmit.bind(this) }, [
      m('.input-group.flex-nowrap.justify-content-end.w-100', [
        this.name_
          ? m('.d-flex', m('span.input-group-text', { style: 'border-radius: .25rem 0 0 .25rem;' }, this.name_))
          : null,
        m(`.flex-grow-1#search_input_dropdown-${this.uuid_}`, { style: 'border-radius: 0 .25rem .25rem 0;' }, [
          m(`input.form-control.w-100${this.isEditable_ ? '' : '.hide-caret'}#search_text_input-${this.uuid_}`, {
            type: 'text',
            value: text,
            placeholder: this.placeholder_,
            autocomplete: 'off',
            required: true,
            class: value ? this.selectedStyleClass_ : '',
            style,
            disabled: this.disabled_,
            oninput: this.onInput.bind(this),
            onclick: this.onInputClick.bind(this),
            onfocus: e => { if (this.onfocus_) { this.onfocus_(e, this.searchState_) } }
          }),

          this.showDropdown_ && m('', m(CustomDropdown, {
            id: `search_input_dropdown_menu-${this.uuid_}`,
            triggerElemId: `search_text_input-${this.uuid_}`,
            body: [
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
            ],
            isAutoPositioning: false,
            cssClass: '.overflow-auto-y',
            cssStyle: 'min-width: 100%; max-height: 500px; border-radius: .25rem;',
            on_close_cb: () => { this.onCloseDropdown(); m.redraw() },
            on_open_cb: () => { this.onOpenDropDown(); m.redraw() }
          }))
        ]), // dropdown

        // edit buttom
        m(
          `.custom-slide-button.text-secondary.pr-3#edit-slide-button-${this.uuid_}`,
          {
            title: this.localized_.globalButtonEdit,
            tabindex: 0,
            style: (this.editableTextMode_ && !this.isEditable_) ? '' : 'display: none;',
            onclick: this.onEdit.bind(this)
          },
          m('i.fas.fa-edit')
        ),

        // clear buttom
        m(
          `.custom-slide-button.text-secondary.pr-3#clear-slide-button-${this.uuid_}`,
          {
            style: ((text || value) && this.isEditable_) ? '' : 'display: none;',
            tabindex: 0,
            onclick: this.clear.bind(this),
          },
          m('i.fas.fa-times')
        ),
      ]),
    ]) // form
  }
}

export default SearchInput
