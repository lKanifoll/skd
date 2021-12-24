/**
 * Common component CustomDialog
 * @module components/common/custom-dialog
 * @see CustomDialog
 */

import m from 'mithril'
import genUuid from 'uuid/v1'
import Localized from '../../models/localiztion'

/**
 * Модальное диалоговое окно без jquery и bootstrap modal. По умолчанию присутствуют кнопки "Принять", "Отмена" и крестик в заголовке выполняющий то же что и "Отмена". По клику вне окна не закроется. Tab работает по кругу в обе стороны. Можно кастомизировать header, body, footer своими компонентами. Есть переадресация.
 *
 * @class CustomDialog
 * @alias CustomDialog
 * */
class CustomDialog {
  /**
   * @property {*} header                            - строка с текстом заголовка или массив из mithril компонент. Если не задан, то отсутствует весь header диалога.
   * @property {*} body                              - строка с текстом или массив из mithril компонент. Если не задан, то отсутствует body диалога.
   * @property {*} footer                            - строка с текстом (хотя казалось бы зачем) или массив из mithril компонент. Предполагается что будет использоваться для добавления кнопок, чекбоксов и тд. Если не задан, то отображаются только стандартные кнопки.
   * @property {function} confirmCb                  - callback функция, вызываемая при нажатии на кнопку "Принять".
   * @property {function} cancelCb                   - callback функция, вызываемая при нажатии на кнопку "Отмена".
   * @property {string} confirmRedirect              - путь (без префикса), куда перейти после выполнения confirmCb. Если не задан, останется на странице.
   * @property {string} cancelRedirect               - путь (без префикса), куда перейти после выполнения cancelCb (клик по кнопке "Отмена" или крестику). Если не задан, останется на странице.
   * @property {string} [cancelBtnText=Отмена]       - текст кнопки отмены.
   * @property {string} [confirmBtnText=Ок]          - текст кнопки подтверждения.
   * @property {boolean} [cancelBtnDisabled=false]   - заблокирована ли кнопка отмены.
   * @property {boolean} [confirmBtnDisabled=false]  - заблокирована ли кнопка подтверждения.
   * @property {boolean} [showConfirmBtn=true]       - показывать ли кнопка подтверждения.
   * @property {boolean} [showCancelBtn=true]        - показывать ли кнопку отмены.
   * @property {boolean} [showCancelCross=true]      - показывать ли крестик в header.
   * @property {boolean} [showFooter=true]           - показывать ли footer.
   * @property {string} confirmBtnStyleClass         - классы (через точку) кнопки подверждения.
   * @property {string} cancelBtnStyleClass          - классы (через точку) кнопки отмены.
   */
  constructor() {
    this.localized_ = new Localized()
    this.id_ = genUuid()
    this.focusableElements_ = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  }

  oninit(vnode) {
    this.confirmRedirect_ = vnode.attrs.confirmRedirect
    this.cancelRedirect_ = vnode.attrs.cancelRedirect
    this.showFooter_ = typeof vnode.attrs.showFooter === 'boolean' ? vnode.attrs.showFooter : true
  }

  oncreate() {
    this.modalContent_ = document.getElementById(this.id_).querySelector('.custom-modal-content')

    this.handleKeyDown = (e) => {
      const modalElement = this.modalContent_
      const isTabPressed = e.key === 'Tab' || e.keyCode === 9
      if (!isTabPressed) { return }

      const focusableElements = this.focusableElements_
      const focusableContent = modalElement.querySelectorAll(focusableElements)
      const firstFocusableElement = focusableContent[0]
      const lastFocusableElement = focusableContent[focusableContent.length - 1]

      if (e.shiftKey) { // if shift key pressed for shift + tab combination
        if (document.activeElement === firstFocusableElement) {
          lastFocusableElement.focus() // add focus for the last focusable element
          e.preventDefault()
        }
      } else if (document.activeElement === lastFocusableElement) { // if focused has reached to last focusable element then focus first focusable element after pressing tab
        firstFocusableElement.focus() // add focus for the first focusable element
        e.preventDefault()
      }
    }

    document.addEventListener('keydown', this.handleKeyDown)
    this.modalContent_.querySelectorAll(this.focusableElements_)[0]?.focus()
  }

  onremove() {
    document.removeEventListener('keydown', this.handleKeyDown)
  }

  /**
   * перейти по указанному пути (без префикса)
   * @type {string}
   */
  redirect(path) {
    return m.route.set(path)
  }

  /** открыть модальное окно через display: block */
  open() {
    const modal = document.getElementById(this.id_)
    modal.style.display = 'block'
  }

  /** закрыть модальное окно через display: none */
  close() {
    const modal = document.getElementById(this.id_)
    modal.style.display = 'none'
  }

  handleWrapperClick() {
    // content.style.animation = 'pulse .1s ease'
    // content.style.animation = 'none'
  }

  handleConfirm(vnode) {
    (vnode.attrs.confirmCb || (() => {}))()
    if (this.confirmRedirect_) this.redirect(this.confirmRedirect_)
  }

  handleCancel(vnode) {
    (vnode.attrs.cancelCb || (() => {}))()
    if (this.cancelRedirect_) this.redirect(this.cancelRedirect_)
  }

  view(vnode) {
    const showConfirmBtn = typeof vnode.attrs.showConfirmBtn === 'boolean' ? vnode.attrs.showConfirmBtn : true
    const showCancelBtn = typeof vnode.attrs.showCancelBtn === 'boolean' ? vnode.attrs.showCancelBtn : true
    const showCancelCross = typeof vnode.attrs.showCancelCross === 'boolean' ? vnode.attrs.showCancelCross : true

    return m(`#${this.id_}.custom-modal`, { onclick: e => this.handleWrapperClick(e) }, [
      m('.custom-modal-content.card', [

        vnode.attrs.header
          ? m('.card-header.d-flex.justify-content-between.align-items-center.bg-white.px-4.pt-4', [
            // this.header_,
            m('.h5.font-weight-bold', vnode.attrs.header),
            showCancelCross
              ? m('button.btn.custom-close-cross.p-0.ml-4', { onclick: () => this.handleCancel(vnode) }, m('i.fas.fa-times.fa-lg'))
              : null,
          ])
          : null,

        vnode.attrs.body
          ? m('.card-body.overflow-auto', [vnode.attrs.body])
          : null,

        this.showFooter_
          ? m('.card-footer.d-flex.justify-content-end.bg-white.p-3', [
            vnode.attrs.footer
              ? m('', vnode.attrs.footer)
              : null,

            showCancelBtn
              ? m(`button.btn${vnode.attrs.cancelBtnStyleClass ? vnode.attrs.cancelBtnStyleClass : '.btn-outline-secondary'}.ml-2`, {
                type: 'button',
                onclick: () => this.handleCancel(vnode),
                disabled: typeof vnode.attrs.cancelBtnDisabled === 'boolean' ? vnode.attrs.cancelBtnDisabled : false
              }, vnode.attrs.cancelBtnText || this.localized_.dialogButtonCancel)
              : null,

            showConfirmBtn
              ? m(`button.btn${vnode.attrs.confirmBtnStyleClass ? vnode.attrs.confirmBtnStyleClass : '.btn-outline-primary'}.ml-2`, {
                type: 'button',
                onclick: () => this.handleConfirm(vnode),
                disabled: typeof vnode.attrs.confirmBtnDisabled === 'boolean' ? vnode.attrs.confirmBtnDisabled : false
              }, vnode.attrs.confirmBtnText || this.localized_.dialogButtonOk)
              : null,
          ])
          : null,
      ])
    ])
  }
}

export default CustomDialog
