/**
 * Common component PieTimer
 * @module components/common/pie-timer
 * @see PieTimer
 */

import m from 'mithril'

/**
 * Заполняющийся через заданное время круг. При заполнении не сбрасывается. Точен от 10 секунд. Можно убрать засечки.
 *
 * @class PieTimer
 * @alias PieTimer
 * */
class PieTimer {
  /**
   * @property {number} seconds           - количество секунд за которое круг заполнится. Точен от 10 секунд.
   * @property {boolean} [showDots=true]  - показывать ли засечки.
   */
  constructor() {
    this.isPlay_ = true
    this.showDots_ = true
    this.deg_ = 0
    this.animation_ = 'M 0 0 v -125 A 125 125 1 0 1 0 -125 z'
  }

  oninit(vnode) {
    if (typeof vnode.attrs.showDots === 'boolean') { this.showDots_ = vnode.attrs.showDots }
    this.seconds_ = vnode.attrs.seconds
    this.delayTime_ = (this.seconds_ / 360) * 1000

    this.drawFunc = () => {
      const PI = Math.PI
      this.deg_++
      this.deg_ %= 360
      const r = (this.deg_ * PI) / 180
      const x = Math.sin(r) * 125
      const y = Math.cos(r) * -125
      const mid = this.deg_ > 180 ? 1 : 0
      this.animation_ = `M 0 0 v -125 A 125 125 1 ${mid} 1 ${x} ${y} z`

      if (this.deg_ === 359) { this.isPlay_ = false }

      if (this.isPlay_) {
        m.redraw()
        setTimeout(this.drawFunc, this.delayTime_)
      }
    }
  }

  oncreate() {
    (this.drawFunc)()
  }

  view() {
    return m('.pie-timer', [
      m('svg.rotate', { viewbox: '0 0 32 32' }, [
        m('path#pie-timer-loader', { transform: 'translate(125, 125)', d: this.animation_ })
      ]),
      this.showDots_
        ? m('.dots', [
          m('span.time.deg0'),
          m('span.time.deg45'),
          m('span.time.deg90'),
          m('span.time.deg135')
        ])
        : null
    ])
  }
}

export default PieTimer
