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
      case 'power':
        text = 'Запитан'
        color = 'success'
        break
      case 'non_power':
        text = 'Не запитан'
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
    return m('tabel.table.table-borderless.table-sm', { style: 'display:block' }, [
      m('thead', [
        m('tr', [
          m('th', 'Датчик'),
          m('th', 'Точка прохода'),
          m('th', 'Нормальное состояние'),
          m('th', 'Фактическое состояние'),
        ])
      ]),

      m('tbody', [inputs.map(item => (item.data_.type !== 'link' ? m('tr', [
        m(`td.${item.access_point ? '' : 'text-muted'}`, item.name),
        m('td', m('a', { href: `#!/skd/access_points?point=${item.access_point}` }, item.access_point_name)),
        m('td', item.access_point ? 'НС' : this.getState('n/a')),
        m('td', item.access_point ? 'ФС' : this.getState('n/a')),
      ]) : null))])
    ])
  }

  renderOutputs(outputs) {
    return m('tabel.table.table-borderless.table-sm', { style: 'display:block' }, [
      m('thead', [
        m('tr', [
          m('th', 'Реле'),
          m('th', 'Точка прохода'),
          m('th', ''),
        ])
      ]),

      m('tbody', [outputs.map(item => (m('tr', [
        m(`td.${item.access_point ? '' : 'text-muted'}`, item.name),
        m('td', m('a', { href: `#!/skd/access_points?point=${item.access_point}` }, item.access_point_name)),
        m('td', item.access_point ? 'запитан' : this.getState('n/a')),
      ])))])
    ])
  }

  renderReaders(readers) {
    return m('tabel.table.table-borderless.table-sm', { style: 'display:block' }, [
      m('thead', [
        m('tr', [
          m('th', 'Считывататель'),
          m('th', 'Точка прохода'),
        ])
      ]),

      m('tbody', [readers.map(item => (m('tr', [
        m(`td.${item.access_point ? '' : 'text-muted'}`, item.name),
        m('td', m('a', { href: `#!/skd/access_points?point=${item.access_point}` }, item.access_point_name)),
      ])))])
    ])
  }

  renderModelAndAddress(elem) {
    return m('p', { style: 'padding-left:0.3rem;' }, [
      m('strong', 'Модель: '),
      elem.model,
      m('span', { style: 'display:inline-block; margin-right: 3rem;' }),
      m('strong', 'Адрес: '),
      elem.address])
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
        isExpanded && children.length > 0 ? m('ul', { style: 'list-style-type:none; margin: 0.5rem 0 1.5rem 0;' }, this.render(children)) : null,
        isExpanded && elem.model && elem.address ? this.renderModelAndAddress(elem) : null,
        isExpanded && elem.inputs ? this.renderInputs(elem.inputs) : null,
        isExpanded && elem.outputs ? this.renderOutputs(elem.outputs) : null,
        isExpanded && elem.readers ? this.renderReaders(elem.readers) : null
      ]))
    }) : null
  }
}
