import m from 'mithril'
import CommandModel from '../../models/command'

export default class Tree {
  constructor(deviceData) {
    this.treeData = deviceData
  }

  getTree(mode = 'device') { // device or point
    this.mode = mode
    return m('ul', { style: 'list-style-type:none; padding-left:0;' }, [this.treeData && this.treeData.length ? this.render(this.treeData) : m('p', 'Нет данных для отображения')])
  }

  getState(state) {
    let text = ''
    let color = ''
    switch (state) {
      case 'S':
        text = 'Работает'
        color = 'success'
        break
      case 'normal_true':
        text = 'Замкнут'
        color = 'success'
        break
      case 'normal_false':
        text = 'Разомкнут'
        color = 'success'
        break
      case 'actual_true':
        text = 'Замкнут'
        color = 'danger'
        break
      case 'actual_false':
        text = 'Разомкнут'
        color = 'danger'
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
        text = 'Включено'
        color = 'success'
        break
      case 'non_power':
        text = 'Выключено'
        color = 'danger'
        break
      default:
        text = 'Неизвестно'
        color = 'secondary'
        break
    }
    return m(`span.badge.badge-${color}`, { style: 'opacity: 0.6;' }, text)
  }

  renderInputs(inputs) {
    return m('table.table.table-bordered', [
      m('thead', [
        m('tr', [
          m('th', { style: 'width: 20%;' }, 'Датчик'),
          this.mode === 'device' ? m('th', { style: 'width: 50%;' }, 'Точка прохода') : null,
          this.mode === 'point' ? m('th', { style: 'width: 10%;' }, 'Адрес') : null,
          m('th', 'Нормальное состояние'),
          m('th', 'Фактическое состояние'),
        ])
      ]),

      m('tbody', inputs.length > 0 ? [inputs.map(item => (item.type !== 'link' ? m('tr', [
        m(`td.${item.access_point ? '' : 'text-muted'}`, item.name),
        this.mode === 'device' ? m('td', m('a', { href: `#!/skd/access_points?point=${item.access_point}` }, item.access_point_name)) : null,
        this.mode === 'point' ? m('td', item.address) : null,
        m('td', item.access_point ? this.getState(`normal_${item.normal_state}`) : this.getState('n/a')),
        // eslint-disable-next-line no-nested-ternary
        m('td', item.access_point ? (item.actual_state === item.normal_state ? this.getState(`normal_${item.normal_state}`) : this.getState(`actual_${item.actual_state}`)) : this.getState('n/a')),
      ]) : null))] : m('tr', m('td', { colspan: 4, style: 'text-align:center' }, 'Нет датчиков для отображения')))
    ])
  }

  renderOutputs(outputs) {
    return m('table.table.table-bordered', [
      m('thead', [
        m('tr', [
          m('th', { style: 'width: 20%;' }, 'Реле'),
          this.mode === 'device' ? m('th', { style: 'width: 50%;' }, 'Точка прохода') : null,
          this.mode === 'point' ? m('th', { style: 'width: 10%;' }, 'Адрес') : null,
          m('th', ''),
        ])
      ]),

      m('tbody', outputs.length > 0 ? [outputs.map(item => (m('tr', [
        m(`td.${item.access_point ? '' : 'text-muted'}`, item.name),
        this.mode === 'device' ? m('td', m('a', { href: `#!/skd/access_points?point=${item.access_point}` }, item.access_point_name)) : null,
        this.mode === 'point' ? m('td', item.address) : null,
        // eslint-disable-next-line no-nested-ternary
        m('td', item.access_point ? (item.actual_state === 'true' ? this.getState('power') : this.getState('non_power')) : this.getState('n/a')),
      ])))] : m('tr', m('td', { colspan: 3, style: 'text-align:center' }, 'Нет реле для отображения')))
    ])
  }

  renderReaders(readers) {
    return m('table.table.table-bordered', [
      m('thead', [
        m('tr', [
          m('th', { style: 'width: 20%;' }, 'Считывататель'),
          this.mode === 'device' ? m('th', 'Точка прохода') : null,
          this.mode === 'point' ? m('th', 'Адрес') : null
        ])
      ]),

      m('tbody', readers.length > 0 ? [readers.map(item => (m('tr', [
        m(`td.${item.access_point ? '' : 'text-muted'}`, item.name),
        this.mode === 'device' ? m('td', m('a', { href: `#!/skd/access_points?point=${item.access_point}` }, item.access_point_name)) : null,
        this.mode === 'point' ? m('td', item.address) : null,
      ])))] : m('tr', m('td', { colspan: 4, style: 'text-align:center' }, 'Нет считывателей для отображения')))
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

  renderFlashBtn(serial) {
    this.diod_ = false
    return m(`button.btn.btn-outline-danger.ml-2${this.diod_ ? '.active' : ''}#flash_btn`, {
      'data-toggle': 'tooltip',
      'data-placement': 'bottom',
      title: 'Включить/выключить красный световой индикатор',
      onclick: (event,) => this.onTestFlash(event, serial)
    }, this.diod_ ? m('i.fas.fa-lightbulb') : m('i.far.fa-lightbulb'))
  }

  onTestFlash(event, serial) {
    event.stopPropagation()
    CommandModel.sendCommandWithSerial(CommandModel.TEST_FLASH, serial)
      .then(() => { this.diod_ = !this.diod_ })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: 'info' }); return }
        this.status_.error = `Не удалось отправить команду: ${err.message}`
      })
  }

  render(tree) {
    return tree ? tree.map(elem => {
      const { children = [], isExpanded = false } = elem

      return m('li', m('', [
        m('h5', {
          onclick: () => {
            elem.isExpanded = !elem.isExpanded
          }
        }, [m('span', { style: 'margin-right:1rem;' }, isExpanded ? m('i.fas.fa-chevron-down') : m('i.fas.fa-chevron-right')),
          elem.state ? this.getState(elem.state) : null,
          m('span', { style: 'margin-left:1rem;' }, elem.label),
          this.mode === 'point' && elem.state ? m('a', {
            href: `#!/skd/access_points?point=${elem.uuid}`,
            style: 'margin-left:1rem;font-size:1rem;',
            title: 'Перейти к настройкам точки прохода'
          }, m('i.fas.fa-link')) : null,
          this.mode === 'device' && elem.serial_num ? this.renderFlashBtn(elem.serial_num) : null
        ]),
        isExpanded && children.length > 0 ? m('ul', { style: 'list-style-type:none; margin: 0.5rem 0 1.5rem 0;' }, this.render(children)) : null,
        isExpanded && elem.model && elem.address ? this.renderModelAndAddress(elem) : null,
        isExpanded && elem.inputs ? this.renderInputs(elem.inputs) : null,
        isExpanded && elem.outputs ? this.renderOutputs(elem.outputs) : null,
        isExpanded && elem.readers ? this.renderReaders(elem.readers) : null
      ]))
    }) : null
  }
}
