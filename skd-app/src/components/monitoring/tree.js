import m from 'mithril'

export default class Tree {
  constructor(deviceData) {
    this.treeData = deviceData
  }

  getTree() {
    return m('ul', { style: 'list-style-type:none; padding-left:0;' }, [this.render(this.treeData)])
  }

  getState(state) {
    let text = ''
    let color = ''
    switch (state) {
      case 'S':
        text = 'Работает'
        color = 'success'
        break
      case 'W':
        text = 'Есть ошибки'
        color = 'warning'
        break
      case 'E':
        text = 'Нет связи'
        color = 'danger'
        break
      default:
        text = 'Неизвестно'
        color = 'secondary'
        break
    }
    return m(`span.badge.badge-${color}`, { style: 'opacity: 0.6' }, text)
  }

  render(tree) {
    return tree ? tree.map(elem => {
      const { children = [], isExpanded = false } = elem

      return m('li', m('h5', [
        m('span', {
          onclick: () => {
            elem.isExpanded = !elem.isExpanded
          }
        }, isExpanded ? m('i.fas.fa-chevron-down') : m('i.fas.fa-chevron-right')),
        m('span', { style: 'margin-left:1rem;margin-right:1.5rem;' }, elem.label),
        elem.state ? this.getState(elem.state) : null,
        isExpanded && children.length > 0 ? m('ul', { style: 'list-style-type:none; margin: 0.5rem 0 1rem 0;' }, this.render(children)) : null
      ]))
    }) : null
  }
}
