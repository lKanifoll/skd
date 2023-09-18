import m from 'mithril'

const ONE_CM_IN_PIXElS = 37.7952755906

export default class PrintButton {
  oninit(vnode) {
    const { attrs: { format = 'qr' } } = vnode
    this.format = format
  }

  view(vnode) {
    const { attrs: { id, additionalClasses = '' } } = vnode

    return m(`button.btn.btn-outline-dark.mt-2.w-100${additionalClasses}`, {
      onclick: () => {
        const canvas = document.getElementById(id)
        const image = canvas.toDataURL()
        const win = window.open()
        win.document.write(`<img
          style="width: ${ONE_CM_IN_PIXElS * (this.format === 'qr' ? 4 : 5.2)}px;
          height: ${ONE_CM_IN_PIXElS * (this.format === 'qr' ? 4 : 2)}px;"
          src='${image}'/>`)

        queueMicrotask(() => {
          win.print()
          win.close()
        })
      },
    }, m('i.fa.fa-print'))
  }
}
