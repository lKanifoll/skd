import m from 'mithril'

const WIDTH = 320
const HEIGHT = 240

export default class PhotoCanvas {
  constructor() {
    this.width_ = 320
    this.height_ = 240

    this.source_ = null
    this.onReturnCb_ = (() => {})
  }

  oninit(vnode) {
    this.source_ = vnode.attrs.source || null
    this.onReturnCb_ = vnode.attrs.on_return_cb || (() => {})
  }

  oncreate() {
    const canvas = document.querySelector('canvas')

    const ctx = canvas.getContext('2d')
    this.drawImageProp(ctx, this.source_)

    this.onReturnCb_(canvas.toDataURL('image/jpeg', 0.7))
  }

  drawImageProp(ctx, image) {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    if (image.width <= WIDTH && image.height <= HEIGHT) { ctx.drawImage(image, 0, 0, WIDTH, HEIGHT); return }

    let x = 0
    let y = 0
    let width = WIDTH
    let height = HEIGHT
    if (image.width / WIDTH >= image.height / HEIGHT) {
      height = (image.height * WIDTH) / image.width
      y = (HEIGHT - height) / 2
    } else {
      width = (image.width * HEIGHT) / image.height
      x = (WIDTH - width) / 2
    }

    ctx.drawImage(image, 0, 0, image.width, image.height, x, y, width, height)
  }

  view() {
    return m('canvas', {
      width: 320,
      height: 240,
    })
  }
}
