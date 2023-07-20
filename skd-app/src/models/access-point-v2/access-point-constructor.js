import m from 'mithril'

export default class AccessPointConstructor {
  /**
   Методы работы с элементами
   */
  htmlGetDynamicKeyValue(keys) {
    let dynamicKey = this.point
    keys = keys.split('.')
    for (let i = 0; i < keys.length; ++i) dynamicKey = dynamicKey[keys[i]]
    return dynamicKey
  }

  htmlSetDynamicKeyValue(keys, value) {
    let dynamicKey = this.point // this.point отправная точка для перехода в более вложенный ключ
    keys = keys.split('.') // Значения передаются в формате keys: 'floors.uuid.name'
    for (let i = 0; i < keys.length; ++i) {
      if (i === keys.length - 1) {
        dynamicKey[keys[i]] = value // На последней итерации мы получаем ссылку на ключ в объекте до того, как сделали новое присваивание ниже
      }
      dynamicKey = dynamicKey[keys[i]] // Последняя итерация в этом месте не имеет смысловой нагрузки
    }
  }

  sortTerraValues(data, index) {
    if (index === 1) return data.sort((a, b) => a - b)
    return data.sort()
  }
  /**
   *******************************************************************************************************
   */

  /**
   Индивидуальные элементы с уникальной логикой
   */
  // html_header() {
  //   return m('.access-point__header', [
  //     m('h5.access-point__header-name', this.point.name),
  //     m('.access-point__header-box', [
  //       // this.html({
  //       //   text: 'Сохранить', method: 'save', class: 'btn-green', html: 'html_btn'
  //       // }),
  //       this.html({
  //         text: 'Создать новую точку на основе этой', method: 'clonePoint', class: 'btn-lightblue', html: 'html_btn'
  //       }),
  //       this.html({
  //         text: 'Удалить', method: 'deletePoint', class: 'btn-red', html: 'html_btn'
  //       })
  //     ])
  //   ])
  // }

  html_header() {
    return m('.access-point__header', [
      m('h5.access-point__header-name', {
        // onclick: e => {
        //   e.target.closest('.access-point').classList.toggle('access-point__header-box__style-flex')
        // }
      }, this.point.name),
      m('.access-point__header-box', [
        // this.html({
        //   text: 'Сохранить', method: 'save', class: 'btn-green', html: 'html_btn'
        // }),
        m('button', {
          class: 'button btn btn-outline-primary',
          onclick: () => {
            this.clonePoint()
          },
          title: 'Создать новую точку прохода на основе этой'
        }, m('i.far.fa-clone')),
        m('button.btn.btn-outline-secondary', {
          title: 'Сохранить изменения',
          onclick: () => {
            this.save()
          },
        }, m('i.far.fa-save')),
        // this.html({
        //   text: 'Создать новую точку на основе этой', method: 'clonePoint', class: 'btn-lightblue', html: 'html_btn'
        // }),
        // this.html({
        //   text: 'Удалить', method: 'deletePoint', class: 'btn-red', html: 'html_btn'
        // }),

        m('button.btn.btn-outline-danger', {
          title: 'Удалить',
          onclick: () => {
            this.deletePoint()
          },
        }, m('i.fas.fa-trash-alt'))
      ])
    ])
  }

  html_types(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', (params.name || 'Тип')),
      this.isPointExists(this.point.uuid) ? m('input.access-point__field-input.access-point__field-input-disabled', { value: this.types[this.point.type], placeholder: this.type, disabled: true })
        : m('select.access-point__field-select', {
          disabled: '',
          value: this.point[params.value],
          onchange: m.withAttr('value', value => {
            this.point[params.value] = value
            m.redraw()
          })
        }, [
          Object.keys(this.types).map(type => m('option', { value: type }, this.types[type]))
        ])
    ])
  }

  html_mode(params) {
    if ((Object.keys(this.algorithms) || []).length < 2) return ''// Если алгоритм всего 1, не отображаем элемент
    return m('.access-point__field', [
      m('.access-point__field-name', (params.name || 'Алгоритм')),
      m('select.access-point__field-select', {
        value: this.point[params.key],
        onchange: m.withAttr('value', value => {
          const old_point = { ...this.point }
          this.point[params.key] = value

          this.changeMode(this.point, old_point)
          m.redraw()
        })
      }, [
        Object.keys(this.algorithms).map(key => m('option', { value: key, selected: this.point[params.key] === key }, this.algorithms[key]))
      ]),
    ])
  }

  html_controller(params) {
    const name = this.point[params.value] ? 'Контроллер' : 'Выберите контроллер'
    return m('.access-point__field', [
      // m('.access-point__field-name', m('strong', (params.name || name))),
      m('.access-point__field-name', m('', name)),
      m('select.access-point__field-select', {
        class: this.point[params.value] ? '' : 'form-control is-invalid',
        value: this.point[params.value],
        onchange: m.withAttr('value', value => {
          const controller = this.point[params.value] // контроллер, который был установлен на точке до смены на другой
          const access_point_uuid = this.point.uuid

          this.changeController(access_point_uuid, controller)

          this.point[params.value] = value
          m.redraw()
        })
      }, [
        // Добавляем пустое значение, чтобы была возможность очистить поле контроллера
        m('option', { value: '' }, ''),
        (this.data.controller_list || []).map(controller => m('option', { value: controller }, controller))
      ])
    ])
  }

  html_input_name(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', params.name),
      m('input.access-point__field-input', {
        type: 'text',
        value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey),
        placeholder: params.placeholder,
        oninput: m.withAttr('value', value => {
          // TODO при пустом значении делать красным обводку и выдать текст
          // TODO после фильтра проверять на похожее название
          if (params.key) this.point[params.key] = value
          else this.htmlSetDynamicKeyValue(params.dynamicKey, value)
        }),
        onblur: () => {
          m.redraw()
        }
      })
    ])
  }
  /**
   *******************************************************************************************************
   */

  /**
   Универсальные элементы
   */
  html_custom_select(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', params.strong === true ? m('strong', (params.name || 'Список без имени')) : (params.name || 'Список без имени')),
      m('select.access-point__field-select', {
        value: this.point[params.value],
        onchange: m.withAttr('value', value => {
          this.point[params.value] = value
          m.redraw()
        })
      }, [
        Object.keys(this[params.property]).map(key => m('option', { value: key, selected: this.point[params.value] === key }, this[params.property][key]))
      ]),
    ])
  }

  html_input_string(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', params.name),
      m('input.access-point__field-input', {
        type: 'text',
        value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey),
        placeholder: params.placeholder,
        oninput: m.withAttr('value', value => {
          if (params.key) this.point[params.key] = value
          else this.htmlSetDynamicKeyValue(params.dynamicKey, value)
          // params.key ? this.point[params.key] = value : this.htmlSetDynamicKeyValue(params.dynamicKey, value)
        }),
        onblur: () => {
          m.redraw()
        }
      })
    ])
  }

  checkForInteger(value) {
    // let minus = ''
    // if (value[0] === '-') {
    //   value = value.substr(1)
    //   minus = '-'
    // }

    value = value.replace(/\D+/gm, '')
    if (Number.isNaN(parseInt(value, 10))) value = ''
    else value = parseInt(value, 10)
    return value
  }

  html_input_integer(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', params.name),
      m('input.access-point__field-input', {
        type: 'text',
        value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey),
        placeholder: params.placeholder,
        oninput: m.withAttr('value', value => {
          value = this.checkForInteger(value)

          // value = value.replace(/\D+/gm, '')

          // value = value.replace(/(?<!^)[^\d]/gm, '')
          // value = value.replace(/^[+-]?(?:\d+\.?\d*|\.\d+)$/gm, '')
          // isNaN(parseInt(value)) ? value = '' : value = parseInt(value)

          // if (Number.isNaN(parseInt(value, 10))) value = ''
          // else value = parseInt(value, 10)
          if (params.key) this.point[params.key] = value
          else this.htmlSetDynamicKeyValue(params.dynamicKey, value)

          // params.key ? this.point[params.key] = value : this.htmlSetDynamicKeyValue(params.dynamicKey, value)
        }),
        onblur: () => {
          if ((params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey)) === '') {
            const default_value = params.default_value || 1
            if (params.key) this.point[params.key] = default_value
            else this.htmlSetDynamicKeyValue(params.dynamicKey, default_value)
            // params.key ? this.point[params.key] = default_value : this.htmlSetDynamicKeyValue(params.dynamicKey, default_value)
          }
          m.redraw()
        }
      })
    ])
  }

  html_select_boolean(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', params.name, m('pre', ' '), m('strong', params.name_strong || '')),
      m('select.access-point__field-select', {
        value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey),
        onchange: m.withAttr('value', value => {
          if (value === 'true') value = true
          else value = false
          // value === 'true' ? value = true : value = false
          if (params.key) this.point[params.key] = value
          else this.htmlSetDynamicKeyValue(params.dynamicKey, value)
          // params.key ? this.point[params.key] = value : this.htmlSetDynamicKeyValue(params.dynamicKey, value)
          m.redraw()
        })
      }, [
        m('option', { value: true, selected: this.point[params.value] === true }, params.true || 'Да'),
        m('option', { value: false, selected: this.point[params.value] === false }, params.false || 'Нет')
      ]),
    ])
  }
  /**
   *******************************************************************************************************
   */

  /**
   Зональные элементы terra
   */
  html_input_terra(params) {
    const terra = (params.name || '').split(':')
    const value = params.value
    const isOuterZone = (this.point[value] || '').split(':')[3] === 'outer'

    return m('.access-point__grid',
      [terra.map((name, index) => this.html_terra(params, value, index)),
        m('label.access-point__field-name.justify-content-center', { key: isOuterZone ? 'outer' : 'inner', style: 'margin-bottom: 4px; ' }, 'Внешняя', [
          m('input.access-point__field-checkbox', {
            checked: isOuterZone,
            type: 'checkbox',
            onchange: e => {
              const terraValue = this.point[value].split(':')
              terraValue[3] = e.target.checked ? 'Внешняя' : 'Внутреняя'
              this.point[value] = terraValue.join(':')
            }
          })
        ]),
      ])
  }

  html_terra(params, value, index) {
    const list = ['zona', 'floor', 'building'][index]
    const name = params.name.split(':')[index]
    const val = (this.point[value] || '').split(':')[index]
    const sortedTerraValues = this.sortTerraValues(this.data[list], index)
    const cssClass = index ? 'access-point__grid-field-no-border' : ''
    return m('.access-point__grid-field', [
      m('.access-point__field-name', { key: value, class: cssClass }, name), [
        m('input.access-point__field-input', {
          type: 'text',
          value: val,
          placeholder: params.placeholder,
          key: params.value,
          oninput: event => {
            const terraValue = this.point[value].split(':')
            terraValue[index] = event.target.value
            this.point[value] = terraValue.join(':')
            event.target.parentNode.querySelector('.access-point__dropdown').style.display = 'block'
          },
          onclick: event => {
            event.target.parentNode.querySelector('.access-point__dropdown').style.display = 'block'
          },
          onblur: event => {
            event.target.parentNode.querySelector('.access-point__dropdown').style.display = 'none'
            m.redraw()
          }
        }),
        m('.access-point__dropdown', sortedTerraValues.map(text => this.html_terra_dropdown({ text, value, index })))
      ]
    ])
  }

  html_terra_dropdown(params) {
    return m('a', {
      class: 'access-point__dropdown-item',
      onmousedown: event => {
        const val = event.target.text
        const terraValue = this.point[params.value].split(':')
        terraValue[params.index] = val
        this.point[params.value] = terraValue.join(':')
        m.redraw()
      }
    }, params.text)
  }
  /**
   *******************************************************************************************************
   */

  /**
   Device
   devices: reader, lock, input
   lpr: считыватель номеров
   */
  html_devices(params) {
    // currentDevice -> проверяем на наличие присвоенного устройства
    const currentDevice = this.getCurrentDeviceForSelect(this.point.controller, params.device_type, params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey))
    return m('.access-point__field', [
      m('.access-point__field-name', (params.name || 'Устройство')),
      m('select.access-point__field-select', {
        value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey),
        onchange: m.withAttr('value', value => {
          this.changeDevice({
            access_point_uuid: this.point.uuid,
            controller: this.point.controller,
            device_type: params.device_type,
            new_device_redis_value: value,
            old_device_redis_value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey)
          }) // От старого значения получить выход на устройство и обнулить его, а после добавить запись access_point в новое
          if (params.key) this.point[params.key] = value
          else this.htmlSetDynamicKeyValue(params.dynamicKey, value)
          // params.key ? this.point[params.key] = value : this.htmlSetDynamicKeyValue(params.dynamicKey, value)
          m.redraw()
        })
      }, [
        m('option', { value: '' }, ''),
        // Отображаем текущее устройство и скрываем его из списка, если оно есть
        currentDevice ? m('option', {
          value: params.key ? this.point[params.key] : this.htmlGetDynamicKeyValue(params.dynamicKey), selected: true, disabled: true, hidden: true
        }, currentDevice.html_name) : '',
        this.getFreeDevicesInController(this.point.controller, params.device_type).map(device => m('option', { value: device.redis_value }, device.html_name))
      ])
    ])
  }

  html_lpr(params) {
    const lpr = this.data.sorted_lpr_by_uuid // lpr -> отсортированные устройство распознавания номеров по uuid
    return m('.access-point__field', [
      m('.access-point__field-name', (params.name || 'Устройство распознавания номеров')),
      m('select.access-point__field-select', {
        value: this.point[params.value],
        onchange: m.withAttr('value', value => {
          // Получаем противоположную сторону для дальнейшей проверки
          const anotherSideLPR = params.value === 'side_a_lpr' ? 'side_b_lpr' : 'side_a_lpr'
          // Если новое устройство совпадают с устройством на другой стороне, то удаляем его на другой стороне
          if (value === this.point[anotherSideLPR]) delete this.point[anotherSideLPR]
          // Если значение пустое, нужно обязательно нужно удалить ключ для lpr (lpr ключа либо нет, либо обязательно значение по uuid шаблону)
          if (!value) delete this.point[params.value]
          else this.point[params.value] = value
          m.redraw()
        })
      }, [
        m('option', { value: '' }, ''),
        Object.keys(lpr).map(uuid => m('option', { value: uuid, selected: this.point[params.value] === uuid }, lpr[uuid].name))
      ])
    ])
  }
  /**
   *******************************************************************************************************
   */

  /**
   Дополнительные параметры
   */
  html_ext_params() {
    const pointExtParams = this.getPointExtParams()
    const freeExtParams = this.getFreeExtParams()
    return m('.access-point__ext-params', [
      // Если нет доп. параметров у точки, скрываем заголовок
      (pointExtParams || []).length ? m('h5.access-point__ext-params-header', 'Дополнительные параметры') : '',
      this.html_ext_params_point(pointExtParams),
      this.html_ext_params_free(freeExtParams),
      this.html({
        text: 'Добавить доп. параметры', method: 'showExtParams', class: 'btn btn-secondary btn-large width-100', html: 'html_btn'
      })
    ])
  }

  html_ext_params_point(pointExtParams) {
    const sortedExtParams = this.sortExtParamsBySectionID(pointExtParams)
    return m('.access-point__ext-params-point', [
      this.html_ext_params_point_list(sortedExtParams)
    ])
  }

  html_ext_params_point_list(sortedExtParams) {
    const sections = Object.keys(sortedExtParams) // Доп. параметры отсортированы по sectionID -> 1, 2, 3, 4
    return sections.map(sectionID => {
      const section = sortedExtParams[sectionID]
      section.sort((a, b) => a.description.localeCompare(b.description)) // Сортируем массив по ключам description в алфовитном порядке
      const header = section[0]?.section || 'Секция без названия' // Получаем название заголовка из первого элемента (у всех они одинаковые)
      return m('.access-point__ext-params-point__body', [
        m('h6.access-point__ext-params-point__header', header),
        section.map(ext_param => this.html_ext_params_point_row(ext_param))
      ])
    })
  }

  html_ext_params_point_row(ext_param) {
    if (ext_param.type === 'integer') return this.html_ext_params_integer(ext_param)
    if (ext_param.type === 'string') return this.html_ext_params_string(ext_param)
    if (ext_param.type === 'boolean') return this.html_ext_params_boolean(ext_param)
    if (ext_param.type === 'enum') return this.html_ext_params_enum(ext_param)
    return ''
  }

  // TODO сделать максимальные и минимальные значения
  html_ext_params_integer(ext_param) {
    return m('.access-point__field', { 'data-ext-param': ext_param.name }, [
      m('.access-point__field-name', ext_param.description),
      m('input.access-point__field-input', {
        type: 'text',
        value: this.point[ext_param.name],
        oninput: m.withAttr('value', value => {
          value = value.replace(/\D+/gm, '')
          if (Number.isNaN(parseInt(value, 10))) value = ''
          else value = parseInt(value, 10)
          // isNaN(parseInt(value)) ? value = '' : value = parseInt(value)
          // TODO сравнивать с максимальным значением
          if (ext_param.max_value && value > ext_param.max_value) value = ext_param.max_value // Проверка на максимальное значение
          this.point[ext_param.name] = value
        }),
        onblur: () => {
          // TODO при пустом значениее возвращать минимальное значение
          if (this.point[ext_param.name] === '') this.point[ext_param.name] = ext_param.min_value || 0
          m.redraw()
        }
      }),
      this.html({
        method: 'deleteExtParam', class: 'button btn btn-outline-danger fas fa-trash-alt', html: 'html_btn_icon'
      })
    ])
  }

  html_ext_params_string(ext_param) {
    return m('.access-point__field', { 'data-ext-param': ext_param.name }, [
      m('.access-point__field-name', ext_param.description),
      m('input.access-point__field-input', {
        type: 'text',
        value: this.point[ext_param.name],
        oninput: m.withAttr('value', value => {
          this.point[ext_param.name] = value
        }),
        onblur: () => {
          m.redraw()
        }
      }),
      this.html({
        method: 'deleteExtParam', class: 'button btn btn-outline-danger fas fa-trash-alt', html: 'html_btn_icon'
      })
    ])
  }

  html_ext_params_enum(ext_param) {
    return m('.access-point__field', { 'data-ext-param': ext_param.name }, [
      m('.access-point__field-name', ext_param.description),
      m('select.access-point__field-select', {
        value: this.point[ext_param.name],
        onchange: m.withAttr('value', value => {
          this.point[ext_param.name] = value
          m.redraw()
        })
      }, [
        m('option', {
          value: this.point[ext_param.value], selected: true, disabled: true, hidden: true
        }),
        ...ext_param.values.map(({ value, label }) => m('option', { value }, label))
      ]),
      this.html({
        method: 'deleteExtParam', class: 'button btn btn-outline-danger fas fa-trash-alt', html: 'html_btn_icon'
      })
    ])
  }

  html_ext_params_boolean(ext_param) {
    return m('.access-point__field', { 'data-ext-param': ext_param.name }, [
      m('.access-point__field-name', ext_param.description),
      m('select.access-point__field-select', {
        value: this.point[ext_param.name],
        onchange: m.withAttr('value', value => {
          if (value === 'true') value = true
          else value = false
          this.point[ext_param.name] = value
          m.redraw()
        })
      }, [
        m('option', {
          value: this.point[ext_param.value], selected: true, disabled: true, hidden: true
        }),
        m('option', { value: true }, 'Да'),
        m('option', { value: false }, 'Нет')
      ]),
      this.html({
        method: 'deleteExtParam', class: 'button btn btn-outline-danger fas fa-trash-alt', html: 'html_btn_icon'
      })
    ])
  }

  html_ext_params_free(freeExtParams) {
    const sortedExtParams = this.sortExtParamsBySectionID(freeExtParams)
    return m('.access-point__ext-params-free', {
      onclick: event => {
        if (event.target.classList.contains('access-point__ext-params-free')) this.hideExtParams(event)
      }
    }, m('.access-point__ext-params-free-body', [
      m('.access-point__ext-params-free-header', [
        m('h5', this.point.name),
        this.html({ method: 'hideExtParams', class: 'button btn btn-outline-secondary fas fa-times', html: 'html_btn_icon' })
      ]),
      m('.access-point__ext-params-free-list', [this.html_ext_params_free_list(sortedExtParams)]),
    ]))
  }

  html_ext_params_free_list(sortedExtParams) {
    const sections = Object.keys(sortedExtParams) // Получаем список ключей, которые являются sectionID у доп. параметра
    return sections.map(sectionID => {
      const section = sortedExtParams[sectionID]
      section.sort((a, b) => a.description.localeCompare(b.description)) // Сортируем массив по алфавиту
      const header = section[0]?.section || 'Секция без названия'
      return m('.access-point__ext-params-free-section', [
        m('h5.access-point__ext-params-free-section-header', header),
        section.map(ext_param => this.html_ext_params_free_row(ext_param))
      ])
    })
  }

  html_ext_params_free_row(ext_param) {
    return m('.access-point__ext-params-free-section-box', { 'data-ext-param': ext_param.name }, [
      m('.access-point__ext-params-free-section-value', `${ext_param.description}`, m('.access-point__ext-params-free-section-value-default', ext_param.description_default)),
      m('button.btn.btn-outline-success', { type: 'submit', onclick: (event) => this.addExtParam(event), title: 'добавить' }, m('i.fa.fa-plus')),
      // this.html({
      //   text: 'Добавить', method: 'addExtParam', class: 'button btn btn-outline-success fa fa-plus', html: 'html_btn'
      // })
    ])
  }
  /**
   *******************************************************************************************************
   */

  /**
   Lift Access Point elements
   */
  html_floors() {
    // if (!this.point.floors) return ''
    if (this.point.type !== 'lift') return ''

    return m('.access-point__floors', [
      m('h5.access-point__floors-header', 'Этажи'),
      this.html_floors_list(),
      this.html({
        text: 'Добавить этаж', method: 'addFloor', class: 'btn-lightblue btn-large width-100', html: 'html_btn'
      }),
    ])
  }

  html_floors_list() {
    if (!this.point.floors) return ''
    const floor_uuid_list = Object.keys(this.point.floors)
    return m('.access-point__floors-list', [
      floor_uuid_list.map(floor_uuid => this.html_floor(floor_uuid))
    ])
  }

  html_floor(uuid) {
    const floor = this.point.floors[uuid]
    if (!floor) return ''
    return m('.access-point__floor', { 'data-floor': uuid }, [
      // Header //
      m('.access-point__floor-header', [
        m('h5.access-point__floor-header-name', `Этаж${`: ${floor.floor}`} ${floor.name ? (`(${floor.name})`) : ''}`),
        this.html({
          // method: 'deleteFloor', class: 'btn-icon btn-red fas fa-trash-alt', html: 'html_btn_icon'
          text: 'Удалить этаж', method: 'deleteFloor', class: 'btn-red', html: 'html_btn'
        }),
      ]),
      // ********** //
      // this.html_floor_header(floor),
      // m('h6.access-point__floor-header-name', `Этаж # ${floor.floor} ${floor.name ? (`(${floor.name})`) : ''}`),
      // this.html({
      //   name: 'Имя', dynamicKey: `floors.${uuid}.name`, html: 'html_input_string', placeholder: 'Название этажа (не обязательно)'
      // }),
      this.html({ name: 'Номер этажа', dynamicKey: `floors.${uuid}.floor`, html: 'html_input_integer' }),
      this.html({
        name: 'Уровень привилегий', dynamicKey: `floors.${uuid}.privilege`, type: 'integer', html: 'html_input_integer', placeholder: '0'
      }),
      this.html({
        name: 'Название этажа', dynamicKey: `floors.${uuid}.name`, html: 'html_input_string'
      }),
      this.html({
        name: 'Контроль', dynamicKey: `floors.${uuid}.control`, html: 'html_select_boolean', true: 'Включен', false: 'Выключен'
      }),
      this.html({
        name: 'Кнопка этажа', dynamicKey: `floors.${uuid}.button`, device_type: 'lock', html: 'html_devices'
      }),
      this.html({
        name: 'Реле индикации', dynamicKey: `floors.${uuid}.busy_indication_relay`, device_type: 'lock', html: 'html_devices'
      }),
      // this.html({ text: 'Удалить этаж', method: 'test', class: 'btn-red', html: 'html_btn' }),
      // this.html_floor_footer(floor)
    ])
  }

  html_floor_header(floor) {
    return m('.access-point__floor-header', [
      m('h6.access-point__floor-header-name', `Этаж${`: ${floor.floor}`} ${floor.name ? (`(${floor.name})`) : ''}`),
      this.html({
        // method: 'test', class: 'btn-icon btn-red fas fa-trash-alt', html: 'html_btn'
        method: 'deleteFloor', class: 'button btn btn-outline-danger fas fa-trash-alt', html: 'html_btn_icon'
      }),
    ])
  }

  html_floor_footer() {
    return m('.access-point__floor-footer', [
      this.html({
        text: 'Удалить этаж', method: 'deleteFloor', class: 'btn-red width-100', html: 'html_btn'
      }),
    ])
  }
  /**
   *******************************************************************************************************
   */

  /**
   Buttons
   */
  html_btn(params) {
    return m('button', {
      class: params.class,
      onclick: event => {
        if (this[params.method]) this[params.method](event)
      }
    }, params.text || 'Сохранить')
  }

  // TODO добавить style с font-size из params и попытаться объединить в один метод два метода хтмл кнопок
  html_btn_icon(params) {
    return m('button', {
      class: params.class,
      onclick: event => {
        if (this[params.method]) this[params.method](event)
      }
    })
  }
  /**
   *******************************************************************************************************
   */

  /**
   HTML
   */
  html_sub_header(name) {
    return m('h6.access-point__sub-header', name || 'Устройства')
  }

  html_delete_point() {
    return m('.access-point__confirm-window.access-point__delete-point-window', {
      onclick: e => {
        const element = e.target
        if (e.target.classList.contains('access-point__delete-point-window')) element.style.display = 'none'
      }
    }, m('.access-point__confirm-window__block', [
      m('h2.access-point__confirm-window__block-action-name', 'Удаление точки'),
      // m('p.access-point__confirm-window__block-text', `Вы действительно хотите удалить "${this.point.name}"?`),
      m('p.access-point__confirm-window__block-text', [
        m('text', 'Вы действительно хотите удалить '),
        m('b', `${this.point.name}`),
        m('text', '?'),
      ]),
      m('.access-point__confirm-window__block-buttons', [
        this.html({
          text: 'Отмена', method: 'hideDeletePointBlock', class: 'button btn btn-outline-secondary btn-large-72', html: 'html_btn'
        }),
        this.html({
          text: 'Удалить', method: 'delete', class: 'button btn btn-outline-danger btn-large-72', html: 'html_btn'
        })
      ]),
    ]))
  }

  html_clone_point() {
    return m('.access-point__confirm-window.access-point__clone-point-window', {
      onclick: e => {
        const element = e.target
        if (e.target.classList.contains('access-point__clone-point-window')) element.style.display = 'none'
      }
    }, m('.access-point__confirm-window__block', [
      m('h2.access-point__confirm-window__block-action-name', 'Создание точки'),
      // m('p.access-point__confirm-window__block-text', `Вы хотите создать новую точку на подобии "${this.point.name}"?`),
      m('p.access-point__confirm-window__block-text', [
        m('text', 'Вы хотите создать новую точку на подобии '),
        m('b', `${this.point.name}`),
        m('text', '?'),
      ]),
      m('.access-point__confirm-window__block-buttons', [
        this.html({
          text: 'Отмена', method: 'hideClonePointBlock', class: 'button btn btn-outline-secondary btn-large-72', html: 'html_btn'
        }),
        this.html({
          text: 'Создать', method: 'clone', class: 'button btn btn-outline-success btn-large-72', html: 'html_btn'
        })
      ]),
    ]))
  }

  htmlRenderPointByAlgorithm(mode) {
    const components = []
    for (const side in mode.algorithm) {
      const modeSettings = mode.settings[side]
      // Если в настройках указано имя, то добавляем компонент заголовка this.html_sub_header с его названием
      if (modeSettings?.name) components.push(this.html_sub_header(modeSettings.name))
      mode.algorithm[side].forEach(field => {
        // TODO сделать возможность создавать элемент ещё путем и объекта, где можно указать другие свойства
        if (typeof field === 'string') components.push(this.htmls[field])
        else {
          components.push(this.htmls[field])
        }
      })
    }

    // По умолчанию добавляем доп. параметры
    // TODO сделать настройки под выбор разных доп параметров в алгоритме (скорей всего выбор из списка всех доп. параметров)
    components.push(this.htmls.ext_params)
    // По умолчанию добавляем кнопку сохранения
    // components.push(this.htmls.btn_save)
    components.push(this.htmls.delete_point)
    components.push(this.htmls.clone_point)
    return components
  }

  html(params) {
    return this[params.html](params)
  }

  get htmls() {
    return {
      // Header
      state: this.html({
        name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select'
      }),
      type: this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
      mode: this.html({
        name: 'Алгоритм', key: 'mode', property: 'algorithms', html: 'html_mode'
      }),
      name: this.html({
        name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Введите имя точки'
      }),
      privilege: this.html({
        name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0'
      }),
      terra: this.html({ name: 'Зона:Этаж:Здание', value: 'terra', html: 'html_input_terra' }),
      identification_method: this.html({
        name: 'Метод идентификации', value: 'identification_method', property: 'identification_methods', html: 'html_custom_select'
      }),
      controller: this.html({ name: 'Контроллер', value: 'controller', html: 'html_controller' }),

      // Side
      reader: this.html({
        name: 'Считыватель', key: 'reader', device_type: 'reader', html: 'html_devices'
      }),
      button: this.html({
        name: 'Кнопка', key: 'button', device_type: 'input', html: 'html_devices'
      }),
      lock: this.html({
        name: 'Реле замка', key: 'lock', device_type: 'lock', html: 'html_devices'
      }),
      open_sensor: this.html({
        name: 'Датчик положения двери', key: 'open_sensor', device_type: 'input', html: 'html_devices'
      }),
      remote_button: this.html({
        name: 'Кнопка удаленного открытия', key: 'remote_button', device_type: 'input', html: 'html_devices'
      }),
      inside_remote_button: this.html({
        name: 'Кнопка подтверждения', key: 'inside_remote_button', device_type: 'input', html: 'html_devices'
      }),
      deny_remote_button: this.html({
        name: 'Кнопка запрета', key: 'deny_remote_button', device_type: 'input', html: 'html_devices'
      }),
      up_lock: this.html({
        name: 'Реле подъёма', key: 'up_lock', device_type: 'lock', html: 'html_devices'
      }),
      down_lock: this.html({
        name: 'Реле опускания', key: 'down_lock', device_type: 'lock', html: 'html_devices'
      }),

      // Side A
      side_a_lock: this.html({
        name: 'Реле замка', key: 'side_a_lock', device_type: 'lock', html: 'html_devices'
      }),
      side_a_open_sensor: this.html({
        name: 'Датчик положения двери', key: 'side_a_open_sensor', device_type: 'input', html: 'html_devices'
      }),
      side_a_remote_button: this.html({
        name: 'Кнопка удаленного открытия', key: 'side_a_remote_button', device_type: 'input', html: 'html_devices'
      }),
      side_a_terra: this.html({ name: 'Зона:Этаж:Здание', value: 'side_a_terra', html: 'html_input_terra' }),
      side_a_reader: this.html({
        name: 'Считыватель', key: 'side_a_reader', device_type: 'reader', html: 'html_devices'
      }),
      side_a_lpr: this.html({ name: 'Устройство распознавания номеров', value: 'side_a_lpr', html: 'html_lpr' }),
      side_a_apb: this.html({
        name: 'Зональный контроль', name_strong: this.getZoneControl('side_a_terra'), key: 'side_a_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен'
      }),
      side_a_identification_method: this.html({
        name: 'Метод идентификации', value: 'side_a_identification_method', property: 'identification_methods', html: 'html_custom_select'
      }),

      // Side B
      side_b_lock: this.html({
        name: 'Реле замка', key: 'side_b_lock', device_type: 'lock', html: 'html_devices'
      }),
      side_b_open_sensor: this.html({
        name: 'Датчик положения двери', key: 'side_b_open_sensor', device_type: 'input', html: 'html_devices'
      }),
      side_b_remote_button: this.html({
        name: 'Кнопка удаленного открытия', key: 'side_b_remote_button', device_type: 'input', html: 'html_devices'
      }),
      side_b_terra: this.html({ name: 'Зона:Этаж:Здание', value: 'side_b_terra', html: 'html_input_terra' }),
      side_b_reader: this.html({
        name: 'Считыватель', key: 'side_b_reader', device_type: 'reader', html: 'html_devices'
      }),
      side_b_lpr: this.html({ name: 'Устройство распознавания номеров', value: 'side_b_lpr', html: 'html_lpr' }),
      side_b_apb: this.html({
        name: 'Зональный контроль', name_strong: this.getZoneControl('side_b_terra'), key: 'side_b_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен'
      }),
      side_b_identification_method: this.html({
        name: 'Метод идентификации', value: 'side_b_identification_method', property: 'identification_methods', html: 'html_custom_select'
      }),

      // Side Inner
      side_inner_reader: this.html({
        name: 'Считыватель', key: 'side_inner_reader', device_type: 'reader', html: 'html_devices'
      }),
      side_inner_open_sensor: this.html({
        name: 'Датчик прохода', key: 'side_inner_open_sensor', device_type: 'input', html: 'html_devices'
      }),
      access_confirmed_relay: this.html({
        name: 'Реле подтверждения прохода', key: 'access_confirmed_relay', device_type: 'lock', html: 'html_devices'
      }),
      busy_indication_relay: this.html({
        name: 'Реле индикации занятости', key: 'busy_indication_relay', device_type: 'lock', html: 'html_devices'
      }),
      side_inner_identification_method: this.html({
        name: 'Метод идентификации', value: 'side_inner_identification_method', property: 'identification_methods', html: 'html_custom_select'
      }),

      card_box_type: this.html({
        name: 'Тип', value: 'card_box_type', property: 'card_box_types', html: 'html_custom_select'
      }),
      side_b_card_box_reader: this.html({
        name: 'Считыватель', key: 'side_b_card_box_reader', device_type: 'reader', html: 'html_devices'
      }),
      side_b_card_box_lock: this.html({
        name: 'Реле забора/возврата', key: 'side_b_card_box_lock', device_type: 'lock', html: 'html_devices'
      }),
      side_b_card_box_sensor: this.html({
        name: 'Датчик забора/возврата карты', key: 'side_b_card_box_sensor', device_type: 'input', html: 'html_devices'
      }),

      // Lift
      lift_floors: this.html({ html: 'html_floors' }),

      // Ext params
      ext_params: this.html({ html: 'html_ext_params' }),

      // Button
      btn_save: this.html({
        text: 'Сохранить', method: 'save', class: 'btn-green btn-large width-100', html: 'html_btn'
      }),
      delete_point: this.html({ html: 'html_delete_point' }),
      clone_point: this.html({ html: 'html_clone_point' }),
    }
  }
}
