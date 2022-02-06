import m from 'mithril'
import genUuid from 'uuid/v1'

/**
 * Кастомный dropdown. Открытие регулируется снаружи.
 * Если ему передать элементы, удовлетворяющие поисковому запросу '.dropdown-item, a, li, option, [tabindex]:not([tabindex="-1"])', то по ним можно будет фокусироваться через стрелки вверх и вниз.
 * Закрывается через кнопку Esc и по клику вне. Открытие по кнопке вниз нужно обрабатывать снаружи.
 * Стандартный бутстраповский не устроил отсутствием поддержки вложенных дропдаунов.
 *
 * @class CustomDropdown
 * @alias CustomDropdown
 */
class CustomDropdown {
  /**
   * @typedef CustomDropdown.Options
   * @type {object}
   * @property {*} body                                 - Тело дропдауна. Митриловская компонента, текст или массив из них.
   * @property {string} triggerElemId                   - Id элемента, на который вешаются обработчики Esc, фокуса по стрелочкам, выбор через Enter.
   * @property {string} id                              - Можно задать Id дропдауна. По умолчанию `dropdown-menu-${this.uuid_}`
   * @property {string} left                            - Свойство CSS left. CustomDropdown спозиционирован абсолютно, так что это, по сути, координата X. Для работы необходимы оба свойства: top и left. Не изменяется при перерисовке.
   * @property {string} top                             - Свойство CSS top. Особенности те же.
   * @property {boolean} [isOutClickClose=true]         - Закрывать ли дропдаун по клику снаружи.
   * @property {boolean} [isAutoPositioning=true]       - Перемещать ли дропдаун на другую сторону, если он упирается в границу экрана.
   *
   * @property {string} cssStyle                        - css стиль дропдауна.
   * @property {string} cssClass                        - css класс дропдауна.
   *
   * @property {function} on_close_cb                   - колбэк на закрытие.
   * @property {function} on_open_cb                    - колбэк на закрытие.
   * @property {function} oncreate                      - колбэк во время митроловского oncreate.
   * @property {function} on_wrapper_context_menu       - oncontextmenu для обертки, по клику на которую закрывается дропдаун.
   */
  constructor() {
    this.uuid_ = genUuid()
    this.componentId_ = `dropdown-container-${this.uuid_}`
    this.handleExternalKeyPressCb_ = (e) => { this.onExternalKeyPress(e) }
    this.handleInternalKeyPress_ = (e) => { this.onInternalKeyPress(e) }
    // this.focusableByArrowsElements_ = '.dropdown-item'
    this.focusableByArrowsElements_ = '.dropdown-item, a, li, option, [tabindex]:not([tabindex="-1"])'
    this.focusableByTabElements_ = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  }

  oninit(vnode) {
    const attrs = vnode.attrs
    this.onCloseCb_ = attrs.on_close_cb || (() => {})
    this.onOpenCb_ = attrs.on_open_cb || (() => {})
    this.oncreate_ = attrs.oncreate || (() => {})
    this.on_wrapper_context_menu_ = attrs.on_wrapper_context_menu || (() => {})
    this.dropdownMenuId_ = attrs.id || `dropdown-menu-${this.uuid_}`
    this.isOutClickClose_ = typeof attrs.isOutClickClose === 'boolean' ? attrs.isOutClickClose : true
    this.isAutoPositioning_ = typeof attrs.isAutoPositioning === 'boolean' ? attrs.isAutoPositioning : true
    this.top_ = attrs.top
    this.left_ = attrs.left
  }

  oncreate(vnode) {
    this.dropdownContainer_ = document.getElementById(this.componentId_)
    this.dropdownContainer_.focus()
    this.triggerElemId_ = vnode.attrs.triggerElemId
    this.dropdownMenu_ = document.getElementById(this.dropdownMenuId_)
    if (this.triggerElemId_) {
      this.triggerElem_ = document.getElementById(this.triggerElemId_)
    } else { this.triggerElem_ = document }

    this.focusItemNum_ = -1

    if (this.triggerElem_) {
      this.triggerElem_.addEventListener('keydown', this.handleExternalKeyPressCb_)
    }
    this.dropdownMenu_.addEventListener('keydown', this.handleInternalKeyPress_)

    if (this.top_ && this.left_) {
      const style = this.dropdownMenu_.style
      style.left = this.left_
      style.top = this.top_
    }

    this.oncreate_(vnode)

    if (this.dropdownMenu_ && this.isAutoPositioning_) {
      this.autoPositioning()
    }
  }

  autoPositioning() {
    const dropdownMenu = this.dropdownMenu_
    const windowWidth = document.documentElement.clientWidth
    const windowHeight = document.documentElement.clientHeight
    const rect = dropdownMenu.getBoundingClientRect()
    const style = dropdownMenu.style
    const top = rect.top
    const left = rect.left

    const topMove = (top > rect.height) && ((top + rect.height) > windowHeight) ? `-${rect.height}px` : '0'
    const leftMove = (left > rect.width) && ((left + rect.width) > windowWidth) ? `-${rect.width}px` : '0'

    style.transform = `translate(${leftMove}, ${topMove})`
  }

  onExternalKeyPress(e) {
    const isEscPressed = e.key === 'Escape' || e.keyCode === 27
    const isArrUpPressed = e.key === 'ArrowUp' || e.keyCode === 38
    const isArrDownPressed = e.key === 'ArrowDown' || e.keyCode === 40
    const isEnterPressed = e.key === 'Enter' || e.keyCode === 13

    if (isEscPressed) {
      this.onClose()
      return
    }

    this.arrowsFocusableContent = this.dropdownMenu_.querySelectorAll(this.focusableByArrowsElements_)
    if (!this.arrowsFocusableContent) { return }
    const firstFocusableElement = this.arrowsFocusableContent[0]
    const contentLength = this.arrowsFocusableContent.length
    const lastFocusableElement = this.arrowsFocusableContent[contentLength - 1]

    if (isArrDownPressed) {
      this.focusItemNum_++
      const currentFocusableElem = this.arrowsFocusableContent[this.focusItemNum_]

      if (this.focusItemNum_ >= contentLength) {
        firstFocusableElement.classList.add('dropdown-item-focus')
        lastFocusableElement.classList.remove('dropdown-item-focus')
        this.focusItemNum_ = 0
        return
      }
      currentFocusableElem.classList.add('dropdown-item-focus')
      if (this.focusItemNum_ > 0) {
        this.arrowsFocusableContent[this.focusItemNum_ - 1].classList.remove('dropdown-item-focus')
      }
    }

    if (isArrUpPressed) {
      this.focusItemNum_--
      const currentFocusableElem = this.arrowsFocusableContent[this.focusItemNum_]

      if (this.focusItemNum_ < 0) {
        lastFocusableElement.classList.add('dropdown-item-focus')
        firstFocusableElement.classList.remove('dropdown-item-focus')
        this.focusItemNum_ = contentLength - 1
        return
      }
      currentFocusableElem.classList.add('dropdown-item-focus')
      if (this.focusItemNum_ < contentLength - 1) {
        this.arrowsFocusableContent[this.focusItemNum_ + 1].classList.remove('dropdown-item-focus')
      }
    }

    if (isEnterPressed) {
      this.arrowsFocusableContent[this.focusItemNum_]?.click()
      this.onClose()
    }
  }

  onInternalKeyPress(e) {
    const isTabPressed = e.key === 'Tab' || e.keyCode === 9
    const isEscPressed = e.key === 'Escape' || e.keyCode === 27

    if (isEscPressed) {
      this.triggerElem_.focus()
      this.onClose()
      return
    }

    this.tabFocusableContent = this.dropdownMenu_.querySelectorAll(this.focusableByTabElements_)
    if (!this.tabFocusableContent) { return }
    const firstFocusableElement = this.tabFocusableContent[0]
    const contentLength = this.tabFocusableContent.length
    const lastFocusableElement = this.tabFocusableContent[contentLength - 1]

    if (this.focusItemNum_ > -1) {
      this.tabFocusableContent[this.focusItemNum_].classList.remove('dropdown-item-focus')
      this.focusItemNum_ = -1
    }

    if (isTabPressed && e.shiftKey) { // if shift key pressed for shift + tab combination
      if (document.activeElement === firstFocusableElement) {
        lastFocusableElement.focus() // add focus for the last focusable element
        e.preventDefault()
      }
    } else if (isTabPressed && document.activeElement === lastFocusableElement) { // if focused has reached to last focusable element then focus first focusable element after pressing tab
      firstFocusableElement.focus() // add focus for the first focusable element
      e.preventDefault()
    }
  }

  onClose() {
    if (this.focusItemNum_ > -1) {
      this.arrowsFocusableContent[this.focusItemNum_].classList.remove('dropdown-item-focus')
      this.focusItemNum_ = -1
    }

    this.onCloseCb_()
    m.redraw()
  }

  onremove() {
    if (this.triggerElem_) {
      this.triggerElem_.removeEventListener('keydown', this.handleExternalKeyPressCb_)
    }
    this.dropdownMenu_.removeEventListener('keydown', this.handleInternalKeyPress_)
  }

  onWrapperClick() {
    if (this.isOutClickClose_) {
      this.onClose()
    }
  }

  onWrapperContextMenu(e) {
    if (this.isOutClickClose_) {
      this.onClose()
    }
    this.on_wrapper_context_menu_(e)
  }

  view(vnode) {
    const attrs = vnode.attrs

    return m(
      '.custom-dropdown-component',
      { id: this.componentId_ },
      [
        m(`.custom-dropdown-menu${attrs.cssClass ? attrs.cssClass : ''}`, {
          id: this.dropdownMenuId_,
          style: attrs.cssStyle || '',
        }, attrs.body),
        m('.close-wrapper', {
          onclick: this.onWrapperClick.bind(this),
          oncontextmenu: this.onWrapperContextMenu.bind(this)
        })
      ]
    )
  }
}

export default CustomDropdown
