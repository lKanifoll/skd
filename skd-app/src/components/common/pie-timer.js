import m from 'mithril'

class PieTimer {
  constructor() {
    this.seconds_ = 10
    this.isPlay_ = true
    this.loader_ = null
    this.deg_ = 0
    this.delayTime_ = (this.seconds_ / 360) * 1000
    // this.animation_ = 'M 0 0 v -125 A 125 125 1 0 1 0 -125 z'
  }

  oncreate() {
    // this.loader_ = document.getElementById('pie-timer-loader')
    // m.mount(document.getElementById('pie-timer-loader'), this.animation_)
    this.draw()
  }

  draw() {
    // console.log(this)
    const PI = Math.PI
    this.deg_++
    this.deg_ %= 360
    const r = (this.deg_ * PI) / 180
    const x = Math.sin(r) * 125
    const y = Math.cos(r) * -125
    const mid = this.deg_ > 180 ? 1 : 0
    // console.log('PI', PI, ' r', r, ' x', x, ' y', y, ' mid', mid)
    // this.animation_ = `M 0 0 v -125 A 125 125 1 ${mid} 1 ${x} ${y} z`

    const anim = `M 0 0 v -125 A 125 125 1 ${mid} 1 ${x} ${y} z`
    // this.loader_.setAttribute('d', anim)
    // m.mount(document.getElementById('pie-timer-loader'), m('path', { transform: 'translate(125, 125)', d: this.animation_ }))
    m.mount(document.getElementById('pie-timer-loader'), { view: () => m('path#pie-timer-loader', { transform: 'translate(125, 125)', d: anim }) })

    if (this.isPlay_) {
      // m.redraw()
      setTimeout(this.draw, this.delayTime_)
    }
  }

  view() {
    return m('.pie-timer', [
      m('svg.rotate', { viewbox: '0 0 250 250' }, [
        // m('path#pie-timer-loader', { transform: 'translate(125, 125)', d: })
        // m('path#pie-timer-loader', { transform: 'translate(125, 125)', d: 'M 0 0 v -125 A 125 125 1 0 1 0 -125 z' })
        // m('#pie-timer-loader')
      ]),
      m('.dots', [
        m('span.time.deg0'),
        m('span.time.deg45'),
        m('span.time.deg90'),
        m('span.time.deg135')
      ])
    ])
  }
}

export default PieTimer
