/**
 * Common component CustomDialog
 * @module components/common/custom-dialog
 * @see CustomDialog
 */

import m from 'mithril'
import genUuid from 'uuid/v1'

/**
 * Модальное диалоговое окно без jquery и bootstrap modal. По умолчанию присутствуют кнопки "Принять", "Отмена" и крестик в заголовке выполняющий то же что и "Отмена". По клику вне окна не закроется. Доступен выбор через клавиатуру - Enter и Escape. Можно кастомизировать header, body, footer своими компонентами. Есть переадресация.
 *
 * @class CustomDialog
 * @alias CustomDialog
 * */
class CustomDialog {
  /**
   * @property {*} header                       - строка с текстом заголовка или массив из mithril компонент. Если не задан, то отсутствует весь header диалога.
   * @property {*} body                         - строка с текстом или массив из mithril компонент. Если не задан, то отсутствует body диалога.
   * @property {*} footer                       - строка с текстом (хотя казалось бы зачем) или массив из mithril компонент. Предполагается что будет использоваться для добавления кнопок, чекбоксов и тд. Если не задан, то отображаются только стандартные кнопки.
   * @property {function} confirmCb             - callback функция, вызываемая при нажатии на кнопку "Принять".
   * @property {function} cancelCb              - callback функция, вызываемая при нажатии на кнопку "Отмена".
   * @property {string} confirmRedirect         - путь (без префикса), куда перейти после выполнения confirmCb. Если не задан, останется на странице.
   * @property {string} cancelRedirect          - путь (без префикса), куда перейти после выполнения cancelCb (клик по кнопке "Отмена" или крестику). Если не задан, останется на странице.
   * @property {boolean} [showConfirmBtn=true]  - показать ли кнопку "Принять".
   * @property {boolean} [showCancelBtn=true]   - показать ли кнопку "Отмена".
   * @property {boolean} [showCancelCross=true] - показать ли крестик в header.
   * @property {boolean} [showFooter=true]      - показать ли footer.
   */
  constructor() {
    this.id_ = genUuid()
    this.handleKeys = e => {
      if (e.key === 'Escape') this.handleCancel()
      if (e.key === 'Enter') this.handleConfirm()
    }
  }

  oninit(vnode) {
    // this.header_ = vnode.attrs.header
    // this.body_ = vnode.attrs.body
    // this.footer_ = vnode.attrs.footer
    this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
    this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
    this.confirmRedirect_ = vnode.attrs.confirmRedirect
    this.cancelRedirect_ = vnode.attrs.cancelRedirect
    this.showConfirmBtn_ = typeof vnode.attrs.showConfirmBtn === 'boolean' ? vnode.attrs.showConfirmBtn : true
    this.showCancelBtn_ = typeof vnode.attrs.showCancelBtn === 'boolean' ? vnode.attrs.showCancelBtn : true
    this.showCancelCross_ = typeof vnode.attrs.showCancelCross === 'boolean' ? vnode.attrs.showCancelCross : true
    this.showFooter_ = typeof vnode.attrs.showFooter === 'boolean' ? vnode.attrs.showFooter : true
  }

  oncreate() {
    window.addEventListener('keyup', this.handleKeys)
  }

  onremove() {
    window.removeEventListener('keyup', this.handleKeys)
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

  handleConfirm() {
    (this.confirmCb_)()
    if (this.confirmRedirect_) this.redirect(this.confirmRedirect_)
  }

  handleCancel() {
    (this.cancelCb_)()
    if (this.cancelRedirect_) this.redirect(this.cancelRedirect_)
  }

  view(vnode) {
    return m(`#${this.id_}.custom-modal`, { onclick: e => this.handleWrapperClick(e) }, [
      m('.custom-modal-content.card', [

        vnode.attrs.header
          ? m('.card-header.d-flex.justify-content-between.align-items-center.bg-white.px-4.pt-4.pb-4', [
            // this.header_,
            m('.font-weight-bold', vnode.attrs.header),
            this.showCancelCross_
              ? m('i.fas.fa-times.custom-close-cross', { onclick: () => this.handleCancel() })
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

            this.showCancelBtn_
              ? m('button.btn.btn-outline-secondary.ml-2', {
                type: 'button',
                onclick: () => this.handleCancel(),
              }, 'Отмена')
              : null,

            this.showConfirmBtn_
              ? m('button.btn.btn-outline-primary.ml-2', {
                type: 'button',
                onclick: () => this.handleConfirm(),
              }, 'Принять')
              : null,
          ])
          : null,
      ])
    ])
  }
}

export default CustomDialog
