import m from 'mithril'
import genUuid from 'uuid/v1'
import Util from '../../../utils/util'
import AuthService from '../../../services/auth'

export default class FormGenerator {
  constructor(schema, point, devices, terras, isAutoConfig = false, context) {
    this.point = point
    this.devices = devices
    this.terras = terras
    this.schema = schema
    this.usedDevices = []
    this.usedLprDevices = []
    this.isAutoConfig = isAutoConfig
    this.context = context
    this.initialController = point.controller
  }

  clearPointDevices() {
    if (this.point.type === 'lift') this.clearAllFloorsDevices()
    for (const key in this.point) {
      if (typeof this.point[key] === 'string') {
        if (this.point[key].includes('reader')
        || this.point[key].includes('input')
        || this.point[key].includes('output')) {
          this.point[key] = ''
        }
      }
    }
  }

  clearAllFloorsDevices() {
    for (const floor_uuid in this.point.floors) {
      for (const key in this.point.floors[floor_uuid]) {
        if (typeof this.point.floors[floor_uuid][key] === 'string') {
          if (this.point.floors[floor_uuid][key].includes('reader')
              || this.point.floors[floor_uuid][key].includes('input')
              || this.point.floors[floor_uuid][key].includes('output')) {
            this.point.floors[floor_uuid][key] = ''
          }
        }
      }
    }
  }

  async save() {
    if (this.point.controller === '' || (!!this.initialController && this.initialController !== this.point.controller)) {
      this.clearPointDevices()
      if (this.point.type === 'lift') {
        this.clearAllFloorsDevices()
      }
    }
    try {
      await m.request({
        method: 'PUT',
        url: `/api/v1/access_points/${this.point.type}/${this.point.uuid}`,
        data: this.point,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(() => {
        const element = document.getElementById('success_save_message')
        if (element) {
          element.style.display = 'block'
          setTimeout(() => { element.style.display = 'none' }, 5000)
        }
        this.initialController = this.point.controller
      })
    } catch (err) {
      const element = document.getElementById('error_save_message')
      if (element) {
        element.textContent = err
        element.style.display = 'block'
        setTimeout(() => {
          element.style.display = 'none'
          element.textContent = 'При сохранении точки возникли ошибки'
        }, 5000)
      }
      if (err.status === 401) { m.route.set('/login') }
    }
  }

  showConfirmModal(id) {
    const element = document.getElementById(id)
    if (element) element.style.display = 'flex'
  }

  generateHeader() {
    return m('.access-point__header', [
      m('h4.access-point__header-name', this.point.name),
      this.isAutoConfig ? null : this.generateAlgorithmSelect(),
      this.isAutoConfig ? this.generateCreateBtn() : this.generateHeaderBtns()
    ])
  }

  generateAlgorithmSelect() {
    const options = []
    for (const key in this.schema) {
      options.push(m('option', { value: key, selected: key === this.point.mode }, this.schema[key].name))
    }
    if (options.length > 1) {
      return m('select.access-point__field-select', {
        onchange: m.withAttr('value', value => {
          this.point.mode = value
          this.renderForm(value)
        }),
        style: 'border-radius: 4px; background-color: white;'
      }, options)
    } return null
  }

  addAdditionalParamsToScheme(schema, point) {
    const paramsList = schema.properties.additional_params_list.items
    paramsList.forEach(item => {
      // eslint-disable-next-line no-prototype-builtins
      if (point.hasOwnProperty(item.key)) {
        schema.properties.additional_params.properties[item.key] = item
      }
    })
  }

  addFloorsToScheme(schema, point) {
    for (const floorItem in point.floors) {
      schema.properties.floors.properties[floorItem] = {
        type: 'object',
        title: point.floors[floorItem].name,
        properties: schema.properties.floor_params_list.items,
        'x-floor-id': floorItem
      }
    }
  }

  generateBooleanSelect(key, property) {
    return m('select', {
      name: key,
      id: key,
      class: 'access-point__field-select',
      disabled: property.disabled,
      onchange: m.withAttr('value', value => {
        this.point[key] = value === 'true'
      })
    }, [
      m('option', { value: true, selected: this.point[key] === true },
        'Да'),
      m('option', { value: false, selected: this.point[key] === false },
        'Нет')
    ])
  }

  generateHeaderBtns() {
    return m('.access-point__header-box', [
      m('button', {
        class: 'button btn btn-outline-primary',
        onclick: () => {
          this.showConfirmModal('confirm-copy-modal')
        },
        title: 'Создать новую точку прохода на основе этой'
      }, m('i.far.fa-clone')),
      m('button.btn.btn-outline-secondary', {
        title: 'Сохранить изменения',
        onclick: () => {
          this.save()
        },
      }, m('i.far.fa-save')),
      !this.point.self_point ? m('button.btn.btn-outline-danger', {
        title: 'Удалить',
        onclick: () => {
          this.showConfirmModal('confirm-deletion-modal')
        },
      }, m('i.fas.fa-trash-alt')) : null
    ])
  }

  generateCreateBtn() {
    return m('.access-point__header-box', [
      m('button', {
        class: 'button btn btn-outline-success',
        onclick: () => {
          this.context.createNewAccessPoint()
        },
        title: 'Создать новую точку'
      }, m('i.fa.fa-plus'))])
  }

  generateDelAddParamsBtn(key, schema) {
    return m('button', {
      class: 'button btn btn-outline-danger fas fa-trash-alt',
      onclick: () => {
        delete this.point[key]
        delete schema.properties[key]
      }
    })
  }

  generateAdditionalParamsBtn() {
    return m('button', {
      class: 'button btn btn-secondary btn-large',
      style: { margin: '20px' },
      onclick: () => {
        const element = document.getElementById('additional-params-modal')
        if (element) element.style.display = 'flex'
      }
    }, 'Добавить дополнительные параметры')
  }

  addAdditionaParam(event) {
    const el = event.target.closest('[data-ext-param]')
    if (el) {
      const ext_param = el.getAttribute('data-ext-param')
      switch (el.getAttribute('data-ext-param-type')) {
        case 'number':
          this.point[ext_param] = Number(document.getElementById(ext_param).value)
          break
        case 'boolean':
          this.point[ext_param] = document.getElementById(ext_param).value === 'true'
          break
        default:
          this.point[ext_param] = document.getElementById(ext_param).value
      }
      m.redraw()
    }
  }

  generateAdditionalParamsList(schema) {
    const element = document.getElementById('additional-params-list')
    if (element) {
      const sortedParamsList = this.sortAdditionalParams(schema.properties.additional_params_list.items)
      const div = []
      for (const key in sortedParamsList) {
        const section = []
        section.push(m('h5.access-point__ext-params-free-section-header', key))
        section.push(sortedParamsList[key].map(item => m('div.access-point__ext-params-free-section-box', {
          'data-ext-param': item.key,
          'data-ext-param-type': item.type,
          style: schema.properties.additional_params.properties[item.key] ? 'display:none;' : ''
        },
        [
          m('div.access-point__ext-params-free-section-value', [
            m('p.mr-2', { style: 'margin-top: 0.5rem; margin-bottom: 0.5rem;' }, item.title),
            item.type === 'boolean' ? m('select', {
              name: item.key,
              id: item.key,
              class: 'access-point__field-select',
              style: 'border-radius: 4px; width: auto; padding-right: 25px;',
              onchange: m.withAttr('value', value => {
                item.default = value === 'true'
              })
            }, [
              m('option', { value: true, selected: item.default === true },
                'Да'),
              m('option', { value: false, selected: item.default === false },
                'Нет')
            ]) : null,
            item.enum ? m('select', {
              name: item.key,
              id: item.key,
              class: 'access-point__field-select',
              style: 'border-radius: 4px; width: auto; padding-right: 25px;',
              onchange: m.withAttr('value', value => {
                item.default = value
              })
            }, item.enum.map((enumValue, index) => m(
              'option',
              { value: enumValue, selected: enumValue === item.default },
              item.enumName[index]
            ))) : null,
            item.type === 'number' ? m('input.access-point__field-input', {
              value: item.default,
              style: 'border-radius: 4px; width:100px;',
              id: item.key,
              oninput: m.withAttr('value', value => {
                item.default = value
              })
            }) : null,
            item.type === 'string' && !item.enum ? m('input.access-point__field-input', {
              value: item.default,
              style: 'border-radius: 4px; width: auto;',
              placeholder: 'введите значение',
              id: item.key,
              oninput: m.withAttr('value', value => {
                item.default = value
              })
            }) : null,
          ]),
          m('button.btn btn-outline-success',
            { onclick: ((event) => this.addAdditionaParam(event)) },
            m('i.fa.fa-plus'))])))
        div.push(m('div.access-point__ext-params-free-section', section))
      }
      m.render(element, div)
    }
  }

  sortAdditionalParams(items) {
    return items.reduce((groups, item) => {
      const group = (groups[item['x-block']] || [])
      group.push(item)
      groups[item['x-block']] = group
      return groups
    }, {})
  }

  generateFloorBtn(schema) {
    return m('div', { style: 'display: flex;flex-direction: row;justify-content: space-between;' }, [
      m('button', {
        class: 'button btn btn-info btn-large',
        style: { margin: '20px', width: '100%' },
        onclick: () => {
          this.generateFloorForm(schema)
          m.redraw()
        }
      }, 'Добавить этаж'),
      m('input', {
        class: 'access-point__field-input',
        style: ' margin: 20px; margin-right:0; width: 50%;border-radius: 4px 0 0 4px;',
        id: 'add-some-floors-input',
        placeholder: 'введите количество этажей',
        type: 'number',
        min: 1
      }),
      m('button', {
        class: 'button btn btn-info btn-large',
        style: ' margin: 20px; margin-left:0; width: 50%;border-radius: 0 4px 4px 0;',
        id: 'add-some-floors-btn',
        onclick: () => {
          for (let i = 0; i < Number(document.getElementById('add-some-floors-input').value); i++) { this.generateFloorForm(schema, i) }
          m.redraw()
        }
      }, 'Добавить несколько этажей'),
    ])
  }

  generateFloorForm(schema, floorNum = 0) {
    const floorUuid = genUuid()
    schema.properties.floors.properties[floorUuid] = { type: 'object', title: '', properties: schema.properties.floor_params_list.items }
    const floorProps = { access_point_uuid: this.point.uuid }
    for (const key in schema.properties.floor_params_list.items) {
      floorProps[key] = schema.properties.floor_params_list.items[key].default || ''
    }
    floorProps.floor = floorNum
    floorProps.name = `Этаж ${floorNum}`
    this.point.floors[floorUuid] = floorProps
  }

  generateForm(schema, point) {
    const formElements = []
    if (point) {
      for (const key in schema.properties) {
        const property = schema.properties[key]
        const div = []
        const label = m(
          'label',
          { for: key, class: 'access-point__field-name' },
          property.title
        )

        if ((property.enum && !property['x-block']) || (property['x-widget'] && property['x-widget'] === 'select')) {
          let options = []
          if (property['x-device-type']) {
            switch (property['x-device-type']) {
              case 'input':
                if (this.point.controller && this.devices[this.point.controller] && this.devices[this.point.controller].input) {
                  this.devices[this.point.controller].input.forEach(item => {
                    if (item.redis_value === point[key]) {
                      if (!this.usedDevices.find(elem => elem === item.redis_value)) { this.usedDevices.push(item.redis_value) }
                    }
                  })
                  const freeInputs = this.devices[this.point.controller].input.filter(item => (!item.access_point && !this.usedDevices.find(elem => elem === item.redis_value))
                  || item.redis_value === point[key] || (item.access_point === this.point.uuid && !this.usedDevices.find(elem => elem === item.redis_value)))
                  options = freeInputs.map((item) => m(
                    'option',
                    {
                      value: item.redis_value,
                      selected: item.redis_value === point[key],
                    },
                    item.html_name
                  ))
                }
                break
              case 'reader':
                if (this.point.controller && this.devices[this.point.controller] && this.devices[this.point.controller].reader) {
                  this.devices[this.point.controller].reader.forEach(item => {
                    if (item.redis_value === point[key]) {
                      if (!this.usedDevices.find(elem => elem === item.redis_value)) { this.usedDevices.push(item.redis_value) }
                    }
                  })
                  const freeReader = this.devices[this.point.controller].reader.filter(item => (!item.access_point && !this.usedDevices.find(elem => elem === item.redis_value))
                    || item.redis_value === point[key] || (item.access_point === this.point.uuid && !this.usedDevices.find(elem => elem === item.redis_value)))
                  options = freeReader.map((item) => m(
                    'option',
                    {
                      value: item.redis_value,
                      selected: item.redis_value === point[key],
                    },
                    item.html_name
                  ))
                }
                break
              case 'output':
                if (this.point.controller && this.devices[this.point.controller] && this.devices[this.point.controller].lock) {
                  this.devices[this.point.controller].lock.forEach(item => {
                    if (item.redis_value === point[key]) {
                      if (!this.usedDevices.find(elem => elem === item.redis_value)) { this.usedDevices.push(item.redis_value) }
                    }
                  })
                  const freeLock = this.devices[this.point.controller].lock.filter(item => (!item.access_point && !this.usedDevices.find(elem => elem === item.redis_value))
                  || item.redis_value === point[key] || (item.access_point === this.point.uuid && !this.usedDevices.find(elem => elem === item.redis_value)))
                  options = freeLock.map((item) => m(
                    'option',
                    {
                      value: item.redis_value,
                      selected: item.redis_value === point[key],
                    },
                    item.html_name
                  ))
                }
                break
              default:
            }
            options.unshift(m('option', { value: '' }, ''))
          } else if (property['x-device']) {
            switch (property['x-device']) {
              case 'controller':
                for (const controll in this.devices) {
                  if (controll !== 'lprDevices') {
                    options.push(m(
                      'option',
                      { value: controll, selected: controll === point[key] },
                      controll
                    ))
                  }
                }
                options.unshift(m('option', { value: '' }, ''))
                break
              case 'lpr':
                if (this.devices.lprDevices) {
                  this.devices.lprDevices.forEach(lpr => {
                    if (lpr.uuid === point[key]) {
                      if (!this.usedLprDevices.find(elem => elem === lpr.uuid)) { this.usedLprDevices.push(lpr.uuid) }
                    }
                  })
                  this.devices.lprDevices.forEach(lpr => {
                    if ((!lpr.link_to_access_point_uuid && !this.usedLprDevices.find(elem => elem === lpr.uuid))
                      || lpr.uuid === point[key]
                      || (lpr.link_to_access_point_uuid === point.uuid && !this.usedLprDevices.find(elem => elem === lpr.uuid))) {
                      options.push(m(
                        'option',
                        { value: lpr.uuid, selected: lpr.uuid === point[key] },
                        lpr.name
                      ))
                    }
                  })
                  options.unshift(m('option', { value: '' }, ''))
                }
                break
              default:
                break
            }
          } else {
            options = property.enum.map((enumValue, index) => m(
              'option',
              { value: enumValue, selected: enumValue === point[key] },
              property.enumName[index]
            ))
          }
          const select = m(
            'select',
            {
              name: key,
              id: key,
              class: `access-point__field-select ${key === 'controller' && (!point[key] || point[key] === '') ? 'form-control is-invalid' : ''}`,
              disabled: this.isAutoConfig ? false : property.disabled,
              onchange: m.withAttr('value', value => {
                if (property.type === 'boolean') {
                  point[key] = value === 'true'
                } else {
                  const oldValue = point[key]
                  point[key] = value
                  switch (property['x-device-type']) {
                    case 'input':
                    case 'reader':
                    case 'output':
                      if (value === '') {
                        const equal = elem => elem === oldValue
                        const index = this.usedDevices.findIndex(equal)
                        if (index >= 0) { this.usedDevices.splice(index, 1) }
                      } else {
                        if (oldValue !== '') {
                          const equal = elem => elem === oldValue
                          const index = this.usedDevices.findIndex(equal)
                          if (index >= 0) { this.usedDevices.splice(index, 1) }
                        }
                        this.usedDevices.push(value)
                      }
                      break
                    default:
                      break
                  }
                  if (property['x-device'] === 'lpr') {
                    if (value === '') {
                      const equal = elem => elem === oldValue
                      const index = this.usedLprDevices.findIndex(equal)
                      if (index >= 0) { this.usedLprDevices.splice(index, 1) }
                    } else {
                      if (oldValue !== '') {
                        const equal = elem => elem === oldValue
                        const index = this.usedLprDevices.findIndex(equal)
                        if (index >= 0) { this.usedLprDevices.splice(index, 1) }
                      }
                      this.usedLprDevices.push(value)
                    }
                  }
                  if (property['x-device'] === 'controller') {
                    if (!!this.initialController && this.initialController !== this.point.controller) {
                      this.clearPointDevices()
                      if (this.point.type === 'lift') {
                        this.clearAllFloorsDevices()
                      }
                    }
                  }
                  if (this.isAutoConfig && key === 'type') {
                    this.context.onTypeChanged(value)
                  }
                }
                m.redraw()
              })
            },
            options
          )
          div.push(m('div.access-point__field', label, select))
        }

        if (property['x-widget']) {
          switch (property['x-widget']) {
            case 'terra': {
              const labels = property.title.split(':')
              const values = point[key] ? point[key].split(':') : ['']
              // eslint-disable-next-line no-loop-func
              let optns = ''
              // eslint-disable-next-line no-loop-func
              const selects = labels.map((lbl, index) => {
                switch (lbl) {
                  case labels[0]:
                    optns = this.terras.zones.map(item => m(
                      'option',
                      {
                        value: item,
                        onclick: () => {
                          document.getElementById(`${key}-${index}-input`).value = item
                          const newTerra = point[key] ? point[key].split(':') : ['']
                          newTerra[index] = item
                          point[key] = newTerra.join(':')
                          document.getElementById(`${key}-${index}-datalist`).style.display = 'none'
                        }
                      },
                      item
                    ))
                    break
                  case labels[1]:
                    optns = this.terras.floors.map(item => m(
                      'option',
                      {
                        value: item,
                        onclick: () => {
                          document.getElementById(`${key}-${index}-input`).value = item
                          const newTerra = point[key] ? point[key].split(':') : ['']
                          newTerra[index] = item
                          point[key] = newTerra.join(':')
                          document.getElementById(`${key}-${index}-datalist`).style.display = 'none'
                        }
                      },
                      item
                    ))
                    break
                  case labels[2]:
                    optns = this.terras.buildings.map(item => m(
                      'option',
                      {
                        value: item,
                        onclick: () => {
                          document.getElementById(`${key}-${index}-input`).value = item
                          const newTerra = point[key] ? point[key].split(':') : ['']
                          newTerra[index] = item
                          point[key] = newTerra.join(':')
                          document.getElementById(`${key}-${index}-datalist`).style.display = 'none'
                        }
                      },
                      item
                    ))
                    break
                  case labels[3]:
                    optns = [
                      m('option', { value: 'Внутренняя', selected: values[index] === 'Внутренняя' || values[index] === undefined },
                        'Нет'),
                      m('option', { value: 'Внешняя', selected: values[index] === 'Внешняя' },
                        'Да')
                    ]
                    break
                  default:
                }
                return m('.access-point__grid-field', [
                  m(
                    'label',
                    { for: key, class: 'access-point__field-name' },
                    lbl
                  ),
                  index !== 3 ? m('input.access-point__field-input', {
                    list: '',
                    type: index === 1 ? 'number' : '',
                    autocomplete: 'off',
                    oninput: m.withAttr('value', value => {
                      const newTerra = point[key] ? point[key].split(':') : []
                      newTerra[index] = value
                      point[key] = newTerra.join(':')
                    }),
                    onchange: m.withAttr('value', value => {
                      const newTerra = point[key] ? point[key].split(':') : []
                      newTerra[index] = value
                      point[key] = newTerra.join(':')
                    }),
                    id: `${key}-${index}-input`,
                    value: values[index],
                    onfocus: () => {
                      document.getElementById(`${key}-${index}-datalist`).style.display = 'block'
                      document.getElementById(`${key}-${index}-input`).style.borderRadius = '4px 4px 0 0'
                    },
                    onkeyup: (event) => {
                      if (event.key === 'Enter' || event.keyCode === 13) {
                        document.getElementById(`${key}-${index}-datalist`).style.display = 'none'
                      }
                    },
                    onblur: () => {
                      setTimeout(() => { document.getElementById(`${key}-${index}-datalist`).style.display = 'none' }, 200)
                    }
                  }) : null,
                  m(
                    index === 3 ? 'select' : 'datalist',
                    {
                      class: index === 3 ? 'access-point__field-select' : '',
                      'data-terra-part-index': index,
                      id: `${key}-${index}-datalist`,
                      onchange: (event => {
                        const el = event.target
                        const i = el.getAttribute('data-terra-part-index')
                        const newTerra = point[key] ? point[key].split(':') : ['']
                        newTerra[i] = el.value
                        point[key] = newTerra.join(':')
                      }),
                    },
                    optns
                  )])
              })
              div.push(m('div.access-point__grid', selects))
              break
            }
            default:
              break
          }
        }

        if (property.type === 'object' && Object.keys(property.properties).length !== 0) {
          if (property['x-floor-id']) {
            div.push([m('h6.access-point__sub-header', {
              style: 'display: flex; justify-content: space-between; line-height: 2;',
              'data-floor-uuid': property['x-floor-id']
            }, property.title, m('button.btn.btn-outline-danger', {
              title: 'Удалить этаж',
              onclick: (event) => {
                const el = event.target.closest('[data-floor-uuid]')
                if (el) {
                  const uuid = el.getAttribute('data-floor-uuid')
                  delete this.point.floors[uuid]
                  delete property[uuid]
                  el.remove()
                }
              },
            }, m('i.fas.fa-trash-alt'))), this.generateForm(property, point.floors[property['x-floor-id']])])
          } else { div.push([m('h5.access-point__sub-header', property.title), this.generateForm(property, point)]) }
        }

        if (property.type === 'array') {
          continue
        }
        if (property['x-block']) {
          if (property.type === 'boolean') {
            div.push(m('div.access-point__field', label, this.generateBooleanSelect(key, property),
              this.generateDelAddParamsBtn(key, schema)))
          } else if (property.enum) {
            const optns = property.enum.map((enumValue, index) => m(
              'option',
              { value: enumValue, selected: enumValue === point[key] },
              property.enumName[index]
            ))
            const slct = m(
              'select',
              {
                name: key,
                id: key,
                class: 'access-point__field-select',
                disabled: this.isAutoConfig ? false : property.disabled,
                onchange: m.withAttr('value', value => {
                  point[key] = value
                })
              },
              optns
            )
            div.push(m('div.access-point__field', label, slct, this.generateDelAddParamsBtn(key, schema)))
          } else {
            const input = m(
              'input',
              {
                type: property.type,
                name: key,
                id: key,
                value: point[key] || property.default,
                class: 'access-point__field-input',
                disabled: this.isAutoConfig ? false : property.disabled,
                oninput: (event => {
                  point[key] = property.type === 'number' ? Number(event.target.value) : event.target.value
                })
              }
            )
            div.push(m('div.access-point__field', label, input, this.generateDelAddParamsBtn(key, schema)))
          }
        }

        if (property.type !== 'object' && !property.enum && !property['x-widget'] && !property['x-block']) {
          if (property.type === 'boolean') {
            div.push(m('div.access-point__field', label, this.generateBooleanSelect(key, property)))
          } else {
            const input = m(
              'input',
              {
                type: property.type,
                name: key,
                id: key,
                value: point[key],
                class: `access-point__field-input ${key === 'floor' && !this.isUniqueFloor(Number(point[key])) ? 'form-control is-invalid' : ''}`,
                disabled: this.isAutoConfig ? false : property.disabled,
                oninput: (event => {
                  point[key] = event.target.value
                }),
                onchange: (event => {
                  point[key] = property.type === 'number' ? Number(event.target.value) : event.target.value
                })
              }
            )
            const invalidFloorText = key === 'floor' ? m('.invalid-tooltip', { style: 'left:unset;right:0' }, 'Номер этажа должен быть уникальным') : null
            div.push(m('div.access-point__field', { style: 'position: relative;' }, label, input, invalidFloorText))
          }
        }
        formElements.push(div)
      }
    } else return null
    return formElements
  }

  isUniqueFloor(floor) {
    let count = 0
    for (const item in this.point.floors) {
      if (this.point.floors[item].floor === floor) {
        count++
      }
    }
    return !(count > 1)
  }

  renderForm(mode = 'default') {
    if (this.schema) {
      if (!this.schema[mode]) {
        mode = 'default'
        const element = document.getElementById('error_shema_message')
        if (element) {
          element.style.display = 'block'
        }
      }
      const activeSchema = this.schema[mode].schema
      if (this.point.type === 'lift') {
        this.addFloorsToScheme(activeSchema, this.point)
      }
      if (!this.isAutoConfig) { this.addAdditionalParamsToScheme(activeSchema, this.point) }
      if (!this.isAutoConfig) { this.generateAdditionalParamsList(activeSchema) }
      return m('div', { class: 'access-point', style: 'display: flex;' },
        [
          this.generateHeader(),
          m('div.access-point__body', this.generateForm(activeSchema, this.point)),
          this.point.type === 'lift' && !this.isAutoConfig ? this.generateFloorBtn(activeSchema) : null,
          this.isAutoConfig ? null : this.generateAdditionalParamsBtn()])
    } return null
  }
}

// m.mount(document.body, {
//   oninit: vnode => {
//     vnode.state.form = new FormGenerator(vnode)
//   },
//   view: vnode => m(
//     'div',
//     vnode.state.form
//   ),
// })
