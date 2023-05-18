import m from 'mithril'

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
          style="width: ${this.format === 'qr' ? '100px' : '200px'};
          height: auto;"
          src='${image}'/>`)

        queueMicrotask(() => {
          win.print()
          win.close()
        })
      },
    }, m('i.fa.fa-print'))
  }
}
