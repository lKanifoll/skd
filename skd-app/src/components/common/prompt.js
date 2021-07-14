import m from 'mithril'

/**
 * Всплывающая подсказка. Имеет position: absolute, так что занимает 75% ширины ближайшего родительского relative элемента.
 * По умолчанию установлен стиль bottom: 5vh и класс .alert-info
 *
 * @class Prompt
 * @alias Prompt
 */
class Prompt {
  /**
   * @typedef Prompt.Options
   * @type {object}
   * @property {string} text                            - Текст сообщения.
   *
   * @property {string} cssStyle                        - css стиль строкой через точку с запятой.
   * @property {string} cssClass                        - css классы через точки.
   */
  onbeforeremove(vnode) {
    vnode.dom.classList.add('animate__fadeOut')
    return new Promise(resolve => {
      setTimeout(resolve, 100)
    })
  }

  view(vnode) {
    const attrs = vnode.attrs

    return m(
      `.alert.position-absolute.d-flex.justify-content-center.w-75.animate__animated.animate__fadeIn${attrs.cssClass ? attrs.cssClass : '.alert-info'}`,
      { style: `${attrs.cssStyle || 'bottom: 5vh;'} --animate-duration: .1s;` },
      m('.h5.mb-0', attrs.text)
    )
  }
}

export default Prompt
