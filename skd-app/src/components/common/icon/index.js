import m from 'mithril'
import icons from './icons'

/**
 * Компонент для отображения svg иконок. Все существующие иконки можно посмотреть вызвав статический  метод showAllIcons.
 * Для добавления новой иконки нарисуйте svg изображение размером 24х24 px, создайте новую функцию в файле icons.js наподобии
 * уже существующих и возвращающую. Если иконка не квадратная, то выяравнивайте её через transform: 'translate(x, y)'.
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
   * @property {string} styleClass           - css классы (через точку).
   * @property {string} cssStyle             - css стили (через точку с запятой).
   */

  /** Return [width, height] */
  static getSize(sizeName) {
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

  static showAllIcons(params = {}) {
    return m('', [
      Object.keys(icons).map(iconName => {
        const icon = icons[iconName]
        const [width, height] = this.getSize(params.size || 'medium')

        return m('.d-flex.mb-2', [
          m('.d-flex.justify-content-center.position-relative.align-items-center', { style: { width, height } }, [
            icon({ color: params.color || '' }),
          ]),
          m('.ml-2', iconName)
        ])
      })
    ])
  }

  view(vnode) {
    const attrs = vnode.attrs
    const icon = icons[attrs.name]

    if (!icon) { throw new Error(`There is no icon with name "${attrs.name}"`) }

    const [width, height] = this.constructor.getSize(attrs.size)
    const nested = attrs.nested
    const params = { ...attrs }

    return m(attrs.styleClass || '', { style: attrs.cssStyle || '' }, [
      icon && m('.d-flex.justify-content-center.position-relative.align-items-center', { style: { width, height } }, [
        icon(params),
        nested && m('.position-absolute.d-flex.justify-content-center.align-items-center', {
          style: {
            width: `${parseInt(width, 10) / 2}px`, height: `${parseInt(height, 10) / 2}px`, right: 0, bottom: 0
          }
        }, nested)
      ])
    ])
  }
}

export default Icon
