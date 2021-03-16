import m from 'mithril'

class CustomDropdown {
  view(vnode) {
    const attrs = vnode.attrs
    // console.log(vnode.attrs)

    return m(
      '.custom-dropdown-component',
      {
        style: `${attrs.isOpened ? 'display: block;' : 'display: none;'}${attrs.cssStyle || ''}`
      },
      [
        m('.custom-dropdown-menu', {
          id: attrs.id || undefined,
        }, attrs.body)
      ]
    )
    // m('.close-wrapper')
  }
}

export default CustomDropdown
