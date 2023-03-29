import m from 'mithril'

export default class DownloadCanvasButton {
  view(vnode) {
    const { attrs: { pic_name, id } } = vnode

    return m('button.btn-sm.btn-outline-dark.mt-2.w-100', {
      onclick: () => {
        const canvas = document.getElementById(id)
        const image = canvas.toDataURL()
        const aDownloadLink = document.createElement('a')
        aDownloadLink.download = `${pic_name}.png`
        aDownloadLink.href = image
        aDownloadLink.click()
      }
    }, m('i.fa.fa-download'))
  }
}
