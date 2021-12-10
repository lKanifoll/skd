/**
 * Common component ExpandArrow
 * @module components/common/graphic-elements/turn-arrow
 * @see ExpandArrow
 */
import m from 'mithril'

/**
 * Поворачивающаяся вниз или вправо стрелочка. Например, для аккордеона.
 * @class ExpandArrow
 * @alias ExpandArrow
 * */
class ExpandArrow {
  /**
   * @property {boolean} [isExpanded=false]   - если true - стрелочка смотрит вниз, иначе вправо.
   * @property {string} icon                  - название иконки. Ожидается в формате .fas.fa-caret- (окончани openName или closeName подставляется компонентом) .
   * @property {string} openName              - окончание названия иконки, отображающее открытое состояние .
   * @property {string} closeName             - окончание названия иконки, отображающее закрытое состояние .
   * @property {object|string} style          - css стили. Если есть, то стили по умолчанию отключаются.
   */
  static handleExpand(e) {
    const arrow = e.currentTarget.querySelector('i')
    arrow.className = arrow.className.replace(/right|down/, match => (match === 'right' ? 'down' : 'right'))
  }

  view(vnode) {
    const attrs = vnode.attrs
    let style = {
      marginRight: '4px',
      width: '16px',
      height: '16px',
      verticalAlign: 'middle',
      textAlign: 'center',
    }

    if (attrs.style) { style = attrs.style }
    const icon = attrs.icon || '.fas.fa-caret-'
    const openName = attrs.openName || 'down'
    const closeName = attrs.closeName || 'right'

    return m(`i${icon}${attrs.isExpanded ? openName : closeName}`, {
      style
    })
  }
}

export default ExpandArrow
