import m from 'mithril'
import icons from './icons'

/**
 * Компонент для отображения svg иконок
 *
 * @class Icon
 * @alias Icon
 */
class Icon {
  /**
   * @typedef Icon.Options
   * @type {object}
   * @property {string} name                 - Имя иконки.
   * @property {string} color                - Цвет иконки.
   * @property {string} [size=Medium]        - Размер иконки. Доступно: 'ExtraSmall' (8х8), 'Small' (16х16), 'Medium' (24х24), 'Large' (32х32), 'ExtraLarge' (48х48).
   *
   * @property {string} cssStyle             - css стиль строкой через точку с запятой.
   * @property {string} cssClass             - css классы через точки.
   */

  /** Return [width, height] */
  getSize(sizeName) {
    switch (sizeName) {
      case 'ExtraSmall':
        return ['8px', '8px']
      case 'Small':
        return ['16px', '16px']
      case 'Medium':
        return ['24px', '24px']
      case 'Large':
        return ['32px', '32px']
      case 'ExtraLarge':
        return ['48px', '48px']
      default:
        return ['24px', '24px']
    }
  }

  view(vnode) {
    const attrs = vnode.attrs
    const icon = icons[attrs.name]
    const [width, height] = this.getSize(attrs.size)
    const params = { color: attrs.color }

    return m('', icon && m('.d-flex.justify-content-center.position-relative.align-items-center', { style: { width, height } }, [
      icon(params),
      attrs.nested && m('.position-absolute.d-flex.justify-content-center.align-items-center', {
        style: {
          width: `${parseInt(width, 10) / 2}px`, height: `${parseInt(height, 10) / 2}px`, right: 0, bottom: 0
        }
      }, attrs.nested)
    ]))
  }
}

export default Icon

/** for tests
 // m(Icon, { name: 'love', nested: m(Icon, { name: 'love' }) }),
 // m(Icon, { name: 'love', nested: m('.w-100.h-100.position-relative', { style: { backgroundColor: 'blue', borderRadius: '50%' } }, m(Icon, { name: 'love', size: 'ExtraSmall' })) }),
 m(Icon, {
          name: 'love',
          // nested: m(
          //   '.w-100.h-100.position-relative.d-flex.align-items-center.justify-content-center',
          //   { style: { backgroundColor: 'blue', borderRadius: '50%' } },
          //   // m(Icon, { name: 'love', size: 'ExtraSmall' })
          //   // m('.w-50.h-50', { style: { backgroundColor: 'red' } })
          // )
        }),
 *
 * */
