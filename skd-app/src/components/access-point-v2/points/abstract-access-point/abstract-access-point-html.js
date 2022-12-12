import m from 'mithril'

export default class AbstractAccessPointHTML {
  /**
   Методы работы с элементами
   */
  htmlGetDeepKeyValue(keys) {
    let deepKey = this.point
    keys = keys.split('.')
    for (let i = 0; i < keys.length; ++i) deepKey = deepKey[keys[i]]
    return deepKey
  }

  htmlSetDeepKeyValue(keys, value) {
    let deepKey = this.point // this.point отправная точка для перехода в более вложенный ключ
    keys = keys.split('.') // Значения передаются в формате keys: 'floors.uuid.name'
    for (let i = 0; i < keys.length; ++i) {
      if (i === keys.length - 1) {
        deepKey[keys[i]] = value // На последней итерации мы получаем ссылку на ключ в объекте до того, как сделали новое присваивание ниже
      }
      deepKey = deepKey[keys[i]] // Последняя итерация в этом месте не имеет смысловой нагрузки
    }
  }

  sortTerraValues(data, index) {
    if (index === 1) return data.sort((a, b) => a - b)
    return data.sort()
  }
  /** ******************************************************************************************************* **/

  /**
   Индивидуальные элементы с уникальной логикой
   */
  html_header() {
    return m('.access-point__header', [
      m('h5.access-point__header-name', this.point.name),
      m('.access-point__header-box', [
        this.html({
          text: 'Создать новую точку на основе этой', method: 'test', class: 'btn-lightblue', html: 'html_btn'
        }),
        this.html({
          text: 'Удалить', method: 'delete', class: 'btn-red', html: 'html_btn'
        })
      ])
    ])
  }

  html_types(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', (params.name || 'Тип')),
      this.isPointExists(this.point.uuid) ? m('input.access-point__field-input.access-point__field-input-disabled', { value: this.types[this.type], placeholder: this.type, disabled: true })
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
    if ((Object.keys(this[params.property]) || []).length < 2) return // Если алгоритм всего 1, не отображаем элемент
    return m('.access-point__field', [
      m('.access-point__field-name', params.strong === true ? m('strong', (params.name || 'Алгоритм')) : (params.name || 'Алгоритм')),
      m('select.access-point__field-select', {
        value: this.point[params.key],
        onchange: m.withAttr('value', value => {
          // TODO получить свойство старого алгоритма, сравнить их с новыми и которых нет, удалить
          this.point[params.key] = value
          m.redraw()
        })
      }, [
        Object.keys(this[params.property]).map(key => m('option', { value: key, selected: this.point[params.key] === key }, this[params.property][key]))
      ]),
    ])
  }

  html_controller(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', m('strong', (params.name || 'Контроллер'))),
      m('select.access-point__field-select', {
        value: this.point[params.value],
        onchange: m.withAttr('value', value => {
          const new_controller = value
          const old_controller = this.point[params.value]
          const access_point_uuid = this.point.uuid

          this.changeController({ new_controller, old_controller, access_point_uuid })

          this.point[params.value] = value
          m.redraw()
        })
      }, [
        // Добавляем пустое значение, чтобы была возможность очистить поле контроллера
        m('option', { value: '' }, ''),
        (this.data.controllers || []).map(controller => m('option', { value: controller }, controller))
      ])
    ])
  }
  /** ******************************************************************************************************* **/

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
        value: params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey),
        placeholder: params.placeholder,
        oninput: m.withAttr('value', value => {
          params.key ? this.point[params.key] = value : this.htmlSetDeepKeyValue(params.deepKey, value)
        }),
        onblur: () => {
          m.redraw()
        }
      })
    ])
  }

  html_input_integer(params) {
    return m('.access-point__field', [
      m('.access-point__field-name', params.name),
      m('input.access-point__field-input', {
        type: 'text',
        value: params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey),
        placeholder: params.placeholder,
        oninput: m.withAttr('value', value => {
          value = value.replace(/\D+/gm, '')
          isNaN(parseInt(value)) ? value = '' : value = parseInt(value)
          params.key ? this.point[params.key] = value : this.htmlSetDeepKeyValue(params.deepKey, value)
        }),
        onblur: () => {
          if ((params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey)) === '') {
            let default_value = params.default_value || 1
            params.key ? this.point[params.key] = default_value : this.htmlSetDeepKeyValue(params.deepKey, default_value)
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
        value: params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey),
        onchange: m.withAttr('value', value => {
          value === 'true' ? value = true : value = false
          params.key ? this.point[params.key] = value : this.htmlSetDeepKeyValue(params.deepKey, value)
          m.redraw()
        })
      }, [
        m('option', { value: true, selected: this.point[params.value] === true }, params.true || 'Да'),
        m('option', { value: false, selected: this.point[params.value] === false }, params.false || 'Нет')
      ]),
    ])
  }
  /** ******************************************************************************************************* **/


  /**
   Зональные элементы terra
   */
  html_input_terra(params) {
    const terra = (params.name || '').split(':')
    const value = params.value
    return m('.access-point__grid', [terra.map((name, index) => this.html_terra(params, value, index))])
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
  /** ******************************************************************************************************* **/

  /**
   Device
   devices: reader, lock, input
   lpr: считыватель номеров
   */
  html_devices(params) {
    // currentDevice -> проверяем на наличие присвоенного устройства
    const currentDevice = this.getCurrentDeviceForSelect(this.point.controller, params.device_type, params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey))
    return m('.access-point__field', [
      m('.access-point__field-name', (params.name || 'Устройство')),
      m('select.access-point__field-select', {
        value: params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey),
        onchange: m.withAttr('value', value => {
          this.changeDevice({
            controller: this.point.controller, device_type: params.device_type, access_point_uuid: this.point.uuid, old_device: params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey), new_device: value
          }) // От старого значения получить выход на устройство и обнулить его, а после добавить запись access_point в новое
          params.key ? this.point[params.key] = value : this.htmlSetDeepKeyValue(params.deepKey, value)
          m.redraw()
        })
      }, [
        m('option', { value: '' }, ''),
        // Отображаем текущее устройство и скрываем его из списка, если оно есть
        currentDevice ? m('option', {
          value: params.key ? this.point[params.key] : this.htmlGetDeepKeyValue(params.deepKey), selected: true, disabled: true, hidden: true
        }, currentDevice.html_name) : '',
        this.getFreeDevicesByController(this.point.controller, params.device_type).map(device => m('option', { value: device.redis_value }, device.html_name))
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
  /** ******************************************************************************************************* **/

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
        text: 'Добавить доп. параметры', method: 'showExtParams', class: 'btn-dark btn-large width-100', html: 'html_btn'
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
    return ''
  }

  html_ext_params_integer(ext_param) {
    return m('.access-point__field', { 'data-ext-param': ext_param.name }, [
      m('.access-point__field-name', ext_param.description),
      m('input.access-point__field-input', {
        type: 'text',
        value: this.point[ext_param.name],
        oninput: m.withAttr('value', value => {
          value = value.replace(/\D+/gm, '')
          isNaN(parseInt(value)) ? value = '' : value = parseInt(value)
          this.point[ext_param.name] = value
        }),
        onblur: () => {
          if (this.point[ext_param.name] === '') this.point[ext_param.name] = 0
          m.redraw()
        }
      }),
      this.html({
        method: 'deleteExtParams', class: 'btn-icon btn-red fas fa-trash-alt', html: 'html_btn_icon'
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
        method: 'deleteExtParams', class: 'btn-icon btn-red fas fa-trash-alt', html: 'html_btn_icon'
      })
    ])
  }

  html_ext_params_boolean(ext_param) {
    return m('.access-point__field', { 'data-ext-param': ext_param.name }, [
      m('.access-point__field-name', ext_param.description),
      m('select.access-point__field-select', {
        value: this.point[ext_param.name],
        onchange: m.withAttr('value', value => {
          value === 'true' ? value = true : value = false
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
        method: 'deleteExtParams', class: 'btn-icon btn-red fas fa-trash-alt', html: 'html_btn_icon'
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
        this.html({ method: 'hideExtParams', class: 'btn-icon fa fa-times', html: 'html_btn_icon' })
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
      this.html({
        text: 'Добавить', method: 'addExtParam', class: 'btn-green', html: 'html_btn'
      })
    ])
  }
  /** ******************************************************************************************************* **/

  /**
   Lift Access Point elements
   */
  html_floors() {
    return m('.access_point_floors', [
      m('h5.access_point_floors-header', 'Этажи'),
      this.html_floors_list(),
      this.html({ text: 'Добавить этаж', method: 'addFloor', class: 'btn-lightblue btn-large width-100', html: 'html_btn' }),
    ])
  }

  html_floors_list() {
    if (!this.point.floors) return
    return m('.access_point_floors-list', [
      Object.keys(this.point.floors).map(floor_uuid => this.html_floor(floor_uuid))
    ])
  }

  html_floor(uuid) {
    const floor = this.point.floors[uuid]
    if (!floor) return ''
    return m('.access_point_floor', { 'data-floor': uuid }, [
      // this.html_floor_header(floor),
      m('h6.access_point_floor-header-name', `Этаж номер ${floor.floor} ${floor.name ? floor.name : ''}`),
      this.html({ name: 'Имя', deepKey: `floors.${uuid}.name`, html: 'html_input_string', placeholder: 'Название этажа (не обязательно)' }),
      this.html({ name: 'Номер этажа', deepKey: `floors.${uuid}.floor`, html: 'html_input_integer' }),
      this.html({ name: 'Уровень привилегий', deepKey: `floors.${uuid}.privilege`, type: 'integer', html: 'html_input_integer', placeholder: '0' }),
      this.html({ name: 'Контроль', deepKey: `floors.${uuid}.control`, html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
      this.html({ name: 'Кнопка этажа', deepKey: `floors.${uuid}.button`, device_type: 'lock', html: 'html_devices' }),
      this.html({ name: 'Реле индикации', deepKey: `floors.${uuid}.busy_indication_relay`, device_type: 'lock', html: 'html_devices' }),
      // this.html({ text: 'Удалить этаж', method: 'test', class: 'btn-red', html: 'html_btn' }),
      this.html_floor_footer(floor)
    ])
  }

  html_floor_header(floor) {
    return m('.access_point_floor-header', [
      m('h6.access_point_floor-header-name', `Этаж номер ${floor.floor_number} ${floor.name ? floor.name : ''}`),
      this.html({ text: 'Удалить этаж', method: 'test', class: 'btn-red', html: 'html_btn' }),
    ])
  }

  html_floor_footer(floor) {
    return m('.access_point_floor-footer', [
      this.html({ text: 'Удалить этаж', method: 'deleteFloor', class: 'btn-red', html: 'html_btn' }),
    ])
  }
  /** ******************************************************************************************************* **/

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
  /** ******************************************************************************************************* **/


  /**
   HTML
   */
  html_sub_header(name) {
    return m('h6.access-point__sub-header', name || 'Устройства')
  }

  htmlRenderPointByAlgorithm(data) {
    const result = []
    for (const key in data.algorithm) {
      const keySettings = data.settings[key]
      if (keySettings?.name) result.push(this.html_sub_header(keySettings.name))
      data.algorithm[key].forEach(field => {
        if (typeof field === 'string') result.push(this.htmls[field])
        else {
          result.push(this.htmls[field])
        }
      })
    }

    // По умолчанию добавляем доп. параметры
    // TODO сделать настройки под выбор разных доп параметров в алгоритме (скорей всего выбор из списка всех доп. параметров)
    result.push(this.htmls.ext_params)
    // По умолчанию добавляем кнопку сохранения
    result.push(this.htmls.btn_save)
    return result
  }

  html(params) {
    return this[params.html](params)
  }

  get htmls() {
    return {
      state: this.html({ name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select' }),
      type: this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
      mode: this.html({ name: 'Алгоритм', key: 'mode', property: 'algorithms', html: 'html_mode' }),
      name: this.html({ name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Введите имя точки' }),
      privilege: this.html({ name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0' }),
      terra: this.html({ name: 'Зона:Этаж:Здание', value: 'terra', html: 'html_input_terra' }),
      identification_method: this.html({ name: 'Метод идентификации', value: 'identification_method', property: 'identification_methods', html: 'html_custom_select' }),
      controller: this.html({ name: 'Контроллер', value: 'controller', html: 'html_controller' }),

      reader: this.html({ name: 'Считыватель', key: 'reader', device_type: 'reader', html: 'html_devices' }),
      button: this.html({ name: 'Кнопка', key: 'button', device_type: 'input', html: 'html_devices' }),
      lock: this.html({ name: 'Реле замка', key: 'lock', device_type: 'lock', html: 'html_devices' }),
      open_sensor: this.html({ name: 'Датчик положения двери', key: 'open_sensor', device_type: 'input', html: 'html_devices' }),
      remote_button: this.html({ name: 'Кнопка удаленного открытия', key: 'remote_button', device_type: 'input', html: 'html_devices' }),
      inside_remote_button: this.html({ name: 'Кнопка подтверждения', key: 'inside_remote_button', device_type: 'input', html: 'html_devices' }),
      deny_remote_button: this.html({ name: 'Кнопка запрета', key: 'deny_remote_button', device_type: 'input', html: 'html_devices' }),
      up_lock: this.html({ name: 'Реле подъёма', key: 'up_lock', device_type: 'input', html: 'html_devices' }),
      down_lock: this.html({ name: 'Реле опускания', key: 'down_lock', device_type: 'input', html: 'html_devices' }),

      side_a_terra: this.html({ name: 'Зона:Этаж:Здание', value: 'side_a_terra', html: 'html_input_terra' }),
      side_a_reader: this.html({ name: 'Считыватель', key: 'side_a_reader', device_type: 'reader', html: 'html_devices' }),
      side_a_lpr: this.html({ name: 'Устройство распознавания номеров', value: 'side_a_lpr', html: 'html_lpr' }),
      side_a_apb: this.html({ name: 'Зональный контроль', name_strong: this.getZoneControll('side_a_terra'), key: 'side_a_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
      side_a_identification_method: this.html({ name: 'Метод идентификации', value: 'side_a_identification_method', property: 'identification_methods', html: 'html_custom_select' }),

      side_b_terra: this.html({ name: 'Зона:Этаж:Здание', value: 'side_b_terra', html: 'html_input_terra' }),
      side_b_reader: this.html({ name: 'Считыватель', key: 'side_b_reader', device_type: 'reader', html: 'html_devices' }),
      side_b_lpr: this.html({ name: 'Устройство распознавания номеров', value: 'side_b_lpr', html: 'html_lpr' }),
      side_b_apb: this.html({ name: 'Зональный контроль', name_strong: this.getZoneControll('side_b_terra'), key: 'side_b_apb', html: 'html_select_boolean', true: 'Включен', false: 'Выключен' }),
      side_b_identification_method: this.html({ name: 'Метод идентификации', value: 'side_b_identification_method', property: 'identification_methods', html: 'html_custom_select' }),

      side_inner_reader: this.html({ name: 'Считыватель', key: 'side_inner_reader', device_type: 'reader', html: 'html_devices' }),
      side_inner_open_sensor: this.html({ name: 'Датчик прохода', key: 'side_inner_open_sensor', device_type: 'input', html: 'html_devices' }),
      access_confirmed_relay: this.html({ name: 'Реле подтверждения прохода', key: 'access_confirmed_relay', device_type: 'lock', html: 'html_devices' }),
      busy_indication_relay: this.html({ name: 'Реле индикации занятости', key: 'busy_indication_relay', device_type: 'lock', html: 'html_devices' }),
      side_inner_identification_method: this.html({ name: 'Метод идентификации', value: 'side_inner_identification_method', property: 'identification_methods', html: 'html_custom_select' }),

      card_box_type: this.html({ name: 'Тип', value: 'card_box_type', property: 'card_box_types', html: 'html_custom_select' }),
      side_b_card_box_reader: this.html({ name: 'Считыватель', key: 'side_b_card_box_reader', device_type: 'reader', html: 'html_devices' }),
      side_b_card_box_lock: this.html({ name: 'Реле забора/возврата', key: 'side_b_card_box_lock', device_type: 'lock', html: 'html_devices' }),
      side_b_card_box_sensor: this.html({ name: 'Датчик забора/возврата карты', key: 'side_b_card_box_sensor', device_type: 'input', html: 'html_devices' }),

      lift_floors: this.html({ html: 'html_floors' }),

      ext_params: this.html({ html: 'html_ext_params' }),
      btn_save: this.html({ text: 'Сохранить', method: 'save', class: 'btn-green btn-large width-100', html: 'html_btn' }),
    }
  }
}
