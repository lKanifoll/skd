import m from 'mithril'
import AccessPoints from '../../models/access-point-v2/access-point'
import DeviceModel from '../../models/device'
import Status from '../status'
import Tree from './tree'
import DropdownInputSearch from '../dropdown-input-search'
import SelectInput from '../common/controls/select-input'

export default class AccessPointState {
  constructor() {
    this.loading = false
    this.points = []
    this.tree = new Tree()
    this.status_ = new Status()
    this.treeData = []
    this.initialTreeData = []
    this.terraOptions = [{ key: 'building', value: 'Здание' },
      { key: 'floor', value: 'Этаж' }]
    this.selectedTerra = []
    this.filters = { status: '' }
  }

  oninit() {}

  onupdate() {
    this.tree = new Tree(this.treeData)
    m.redraw()
  }

  oncreate() {
    this.loadData()
  }

  loadData() {
    this.loading_ = true
    AccessPoints.loadAll()
      .then(points => {
        this.points = points
        return DeviceModel.loadAll()
      }).then(devices => {
        this.devices = devices
        this.makePointsMap(this.points)
        this.tree = new Tree(this.treeData)
        this.loading = false
      })
      // .catch(err => {
      //   if (err.status === 401) { m.route.set('/login'); return }
      //   this.status_.error = `Не удалось загрузить данные: ${err.message}`
      //   this.loading = false
      // })
  }

  makePointsMap(points) {
    points.forEach(item => {
      const terraInfo = item.point.terra ? item.point.terra.split(':') : ['']
      this.treeData.push({
        label: item.name,
        state: 'n',
        uuid: item.uuid,
        inputs: this.getSensors('input', item.point),
        outputs: this.getSensors('output', item.point),
        readers: this.getSensors('reader', item.point),
        room: terraInfo[0] ? terraInfo[0] : '',
        floor: terraInfo[1] ? terraInfo[1] : '',
        building: terraInfo[2] ? terraInfo[2] : ''
      })
    })
    this.initialTreeData = this.treeData.map(a => ({ ...a }))
  }

  getSensors(type, point) {
    const result = []
    const uuidRegExp = /[a-z0-9-]*/
    const addressRegExp = /\/[a-z]*\/[0-9]/
    for (const key in point) {
      if (typeof point[key] === 'string' && point[key].includes(`/${type}/`)) {
        const uuid = uuidRegExp.exec(point[key])[0]
        const address = addressRegExp.exec(point[key])[0]
        const dev = this.findDevice(uuid)
        result.push({
          id: point[key],
          address: dev.address,
          name: this.getSensorName(dev, address)
        })
      }
    }

    return result
  }

  findDevice(uuid) {
    const index = this.devices.findIndex(item => item.uuid === uuid)
    return this.devices[index]
  }

  getSensorName(device, address) {
    const index = device.subdevices_.findIndex(item => item.address === address)
    return device.subdevices_[index].name
  }

  searchAccessPointByName(value) {
    this.treeData = this.initialTreeData.map(a => ({ ...a }))
    if (value) {
      this.treeData = this.treeData.filter(item => item.label.toLowerCase().includes(value.toLowerCase()))
    }
  }

  createNewDropdownFilter(prop) {
    return m(DropdownInputSearch, {
      val_cell: prop.val_cell || '',
      title_cell: prop.title_cell || '',
      optionsList: prop.optionsList,
      current_value: this[prop.filterName],
      search_value: this[prop.search_value],
      func_mode_: prop.func_mode,
      input_label_: prop.label,
      list_name: prop.filterName,
      on_input_cb: value => {
        this[prop.search_value] = value
        if (prop.funcSearch && this[prop.search_value]) {
          this[prop.funcSearch]()
        }
        m.redraw()
      },
      on_input_cb_2: value => {
        this[prop.filterName] = value
        this.groupingByTerra()
        m.redraw()
      },
      accept_new_values: false,
    })
  }

  groupingByTerra() {
    if (this.selectedTerra.length) {
      if (this.selectedTerra.length === 1) {
        const group = this.groupBy(this.initialTreeData, this.selectedTerra[0].val)
        this.treeData = []
        for (const key in group) {
          this.treeData.push({ label: key || `Не указано - ${this.selectedTerra[0].title}`, children: group[key] })
        }
      } else {
        const group = this.groupBy(this.initialTreeData, 'building')
        this.treeData = []
        for (const key in group) {
          const subGroup = this.groupBy(group[key], 'floor')
          const temp = []
          for (const k in subGroup) {
            temp.push({ label: k || 'Не указано - этаж', children: subGroup[k] })
          }
          this.treeData.push({ label: key || 'Не указано - здание', children: temp })
        }
      }
    } else {
      this.treeData = this.initialTreeData.map(a => ({ ...a }))
    }
  }

  groupBy(array, key) {
    return array.reduce((result, x) => {
      (result[x[key]] = result[x[key]] || []).push(x)
      return result
    }, {})
  }

  renderFilterByAccessPointSelect() {
    return m('.col-4', m(SelectInput, {
      model: this.filters,
      model_prop: 'status',
      name: 'Фильтр по точкам',
      css_class: 'mb-4',
      options: [{ value: 'ALL', name: 'Все точки' },
        { value: 'SUCCESS', name: 'Корректно работающие точки' },
        { value: 'ERRORS', name: 'Точки с ошибками' }]
    }))
  }

  renderFilterByNameInput() {
    return m('.row', (m('.col-6', m('input', {
      class: 'form-control mb-4',
      oninput: m.withAttr('value', value => {
        this.searchAccessPointByName(value)
      }),
      placeholder: 'Поиск по имени точки прохода'
    }))))
  }

  renderGroupingInput() {
    return m('.col-4', this.createNewDropdownFilter({
      label: 'Группировать по',
      func_mode: 'multiselect',
      optionsList: this.terraOptions,
      val_cell: 'key',
      title_cell: 'value',
      filterName: 'selectedTerra',
    }))
  }

  renderFilterPanel() {
    return m('div', [this.renderFilterByNameInput(),
      m('.row', this.renderFilterByAccessPointSelect(), this.renderGroupingInput())])
  }

  view() {
    return m('monitoring', [m('h1', 'Состояние точек прохода'),
      this.renderFilterPanel(),
      this.tree.getTree('point')])
  }
}
