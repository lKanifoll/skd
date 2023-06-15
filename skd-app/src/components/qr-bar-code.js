import m from 'mithril'
import QRCode from 'qrcode'
import JsBarcode from 'jsbarcode'

export default class QrBarCode {
  oninit(vnode) {
    const { attrs: { code, format, id } } = vnode
    this.code = code || 0
    this.format = format || 'qr'
    this.id = id || 'qr_bar_code'
  }

  oncreate(vnode) {
    const { dom: canvas } = vnode
    if (this.format === 'qr') {
      QRCode.toCanvas(canvas, this.code, { errorCorrectionLevel: 'H', scale: 15 }).then(() => {
        canvas.style.width = '100%'
        canvas.style.height = 'auto'
      })
    } else {
      JsBarcode(canvas, this.code, {
        format: 'EAN13', width: 4, height: 150
      })
    }
  }

  view() {
    return m(`canvas.shadow.d-block.my-2#${this.id}`, { style: 'width: 100%; height: auto' })
  }
}
