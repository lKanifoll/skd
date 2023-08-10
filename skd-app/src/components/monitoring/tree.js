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

  renderInputs(inputs) {
    return m('tabel', [
      m('thead', [
        m('tr', [
          m('th', 'Датчик'),
          m('th', 'Точка прохода'),
          m('th', 'Нормальное состояние'),
          m('th', 'Фактическое состояние'),
        ])
      ]),

      m('tbody', [inputs.map(item => (item.data_.type !== 'link' ? m('tr', [
        m('td', item.data_.name),
        m('td', item.data_.access_point),
        m('td', 'НС'),
        m('td', 'ФС'),
      ]) : null))])
    ])
  }

  render(tree) {
    return tree ? tree.map(elem => {
      const { children = [], isExpanded = false } = elem

      return m('li', m('', [
        m('h5', {
          onclick: () => {
            elem.isExpanded = !elem.isExpanded
          }
        }, [m('span', isExpanded ? m('i.fas.fa-chevron-down') : m('i.fas.fa-chevron-right')),
          m('span', { style: 'margin-left:1rem;margin-right:1.5rem;' }, elem.label),
          elem.state ? this.getState(elem.state) : null]),
        // eslint-disable-next-line no-nested-ternary
        isExpanded && children.length > 0 ? (children.type === 'inputs' ? this.renderInputs(children.data) : m('ul', { style: 'list-style-type:none; margin: 0.5rem 0 1rem 0;' }, this.render(children))) : null,
      ]))
    }) : null
  }
}
