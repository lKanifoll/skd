import m from 'mithril'
import SkdModuleModel from '../models/skd-module'

export default class SkdModules {
  constructor() {
    this._tableHead = [
      { name: 'Имя алгоритма', link: 'name' },
      { name: 'Тип точки', link: 'access_point_type' },
      { name: 'Доп. параметры', link: 'additional_parameters' },
      { name: 'Точки прохода', link: 'access_points_in_use' },
      { name: 'Версия', link: 'version' },
      { name: 'Описание', link: 'module_description' },
      { name: 'Удалить', link: 'delete' }
    ]
    this._data = []
    this._selectedRow = null
    this.loadData()
  }

  async loadData() {
    try {
      this._data = await SkdModuleModel.fetchAll()
      m.redraw()
    } catch (err) {
      this._errorMessage = err.message || 'Неизвестная ошибка'
    }
  }

  componentSkdModulesTable() {
    return m('div', { class: 'skd-modules-table' },
      m('table.table.table-bordered.shadow', { access_points_table: true }, [
        m('thead', [
          m('tr', this._tableHead.map((item) => m('th', item.name)))
        ]),
        m('tbody', { style: 'cursor: pointer' }, [
          this._data
            ? this._data.map(rowData => (rowData !== this._selectedRow
              ? m('tr', {
                onclick: () => {
                  this._selectedRow = rowData
                  m.redraw()
                }
              }, this._tableHead.map(column => {
                const key = column.link
                if (key === 'delete') {
                  return m('td', m('button.btn.btn-outline-danger', {
                    onclick: (e) => {
                      e.stopPropagation()
                      this.deleteModule(rowData)
                    }
                  }, m('i.fas.fa-trash-alt')))
                }
                let value = rowData[key] || 'Нет'
                if (Array.isArray(value)) {
                  value = value.length
                }
                return m('td', value)
              }))
              : this.getRowDetails(rowData)))
            : m('tr', { class: 'text-center' }, [
              m('td', { colspan: 7 }, 'Загрузка данных...')
            ]),
          m('tr', {
            onclick: event => { event.stopPropagation() }
          }, [
            m('th.text-center', { colspan: 7 }, [
              m('span', {
                style: 'cursor: pointer;',
                onclick: event => {
                  event.stopPropagation()
                  event.target.nextElementSibling.click()
                }
              }, 'Установить новый алгоритм'),
              m('input[type=file]', {
                accept: 'application/json',
                style: 'display: none;',
                onchange: event => this.handleFileUpload(event)
              })
            ])
          ])
        ])
      ]))
  }

  getRowDetails(rowData) {
    return m('tr', [
      m('td[colspan=6]', [
        m('div.card', [
          m('div.card-header', {
            onclick: (e) => {
              e.stopPropagation()
              this._selectedRow = null
              m.redraw()
            }
          }, [
            m('div.row.align-items-center', [
              m('div.col', [
                m('h5', `${rowData.access_point_type}: ${rowData.name}`)
              ]),
              m('div.col.text-right', [
                m('div', [
                  m('button.btn.btn-outline-danger', { type: 'button', onclick: (e) => { e.stopPropagation() } }, [
                    m('i.fas.fa-trash-alt')
                  ])
                ])
              ])
            ])
          ]),
          m('div.card-body', [
            m('p', { style: { 'font-weight': 'bold' } }, 'Описание:'),
            m('p', rowData.module_description),
            m('h6', { style: { 'font-weight': 'bold', 'padding-top': '10px' } }, 'Дополнительные параметры:'),
            rowData.additional_parameters.length > 0
              ? m('table.table.table-bordered.table-sm', [
                m('thead', [
                  m('tr', [
                    m('th', 'Имя параметра'),
                    m('th', 'Тип'),
                    m('th', 'Значение по умолчанию'),
                  ])
                ]),
                m('tbody', rowData.additional_parameters.map(param => m('tr', [
                  m('td', param.additional_parameter_name),
                  m('td', param.additional_parameter_type),
                  m('td', param.additional_parameter_value),
                ])))
              ])
              : m('p', 'Отсутствуют'),
            m('h6', { style: { 'font-weight': 'bold', 'padding-top': '10px' } }, 'Точки прохода, использующие алгоритм:'),
            rowData.access_points_in_use.length > 0
              ? m('.list-group', rowData.access_points_in_use.map(point => m('.list-group-item', point.access_point_name)))
              : m('p', 'Отсутствуют'),
          ])
        ])
      ])
    ])
  }

  async handleFileUpload(event) {
    const file = event.target.files[0]
    if (file) {
      try {
        const jsonData = await this.readFileAsJSON(file)
        await SkdModuleModel.uploadModule(jsonData)
        await this.loadData()
      } catch (err) {
        this._errorMessage = err.message || 'Неизвестная ошибка'
      }
    }
    event.target.value = ''
  }

  async deleteModule(rowData) {
    try {
      await SkdModuleModel.deleteModule(rowData.uuid)
      await this.loadData()
    } catch (err) {
      this._errorMessage = err.message || 'Неизвестная ошибка'
    }
  }

  readFileAsJSON(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = event => {
        try {
          const jsonData = JSON.parse(event.target.result)
          resolve(jsonData)
        } catch (error) {
          reject(new Error('Ошибка при чтении JSON файла'))
        }
      }
      reader.onerror = () => reject(new Error('Ошибка при чтении файла'))
      reader.readAsText(file)
    })
  }

  view() {
    return m('div', { class: 'skd-modules' }, [
      this._errorMessage && m('.alert.alert-danger.alert-dismissible.fade.show', { role: 'alert' }, [
        m('strong', 'Ошибка! '),
        this._errorMessage,
        m('button.close.error-close', {
          type: 'button',
          'data-dismiss': 'alert',
          'aria-label': 'Close',
          onclick: () => {
            this._errorMessage = null
            m.redraw()
          }
        }, [
          m('span', { 'aria-hidden': 'true' }, '×')
        ])
      ]),
      this.componentSkdModulesTable()
    ])
  }
}
