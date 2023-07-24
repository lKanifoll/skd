import m from 'mithril'
import SkdModuleModel from '../models/skd-module'
import AccessPointModel from '../models/access-point-v2/access-point'

export default class SkdModules {
  constructor() {
    this._tableHead = [
      { name: 'Имя алгоритма', link: 'name' },
      { name: 'Тип точки', link: 'access_point_type' },
      // { name: 'Доп. параметры', link: 'additional_parameters' },
      { name: 'Точки прохода', link: 'access_points_in_use' },
      { name: 'Версия', link: 'version' },
      { name: 'Описание', link: 'module_description' },
      { name: 'Удалить', link: 'delete' }
    ]
    this._accessPointsTypesMap = {
      single: 'Односторонняя',
      double: 'Двусторонняя',
      turnstile: 'Турникет',
      turnstile_with_card_box: 'Турникет с картоприемником',
      lift: 'Лифт',
      barrier: 'Шлагбаум',
      mantrap: 'Шлюз',
    }
    this._data = []
    this._accessPoints = []
    this._selectedRow = null
    this._isLoading = false
    this.loadData()
  }

  async loadData() {
    this._isLoading = true
    try {
      this._data = await SkdModuleModel.fetchAll()
      this._accessPoints = await AccessPointModel.loadAll()
      m.redraw()
    } catch (err) {
      this._errorMessage = err.message || 'Неизвестная ошибка'
    }
    this._isLoading = false
  }

  componentSkdModulesTable() {
    return m('div', { class: 'skd-modules-table' },
      m('table.table.table-bordered.shadow', {
        class: this._isLoading ? 'loading' : '',
        access_points_table: true
      }, [
        m('thead', [
          m('tr', this._tableHead.map((item) => m('th', { style: { 'vertical-align': 'middle' } }, item.name)))
        ]),
        m('tbody', {
          style: 'cursor: pointer'
        }, [
          this._data
            ? this._data.map(rowData => (rowData !== this._selectedRow
              ? m('tr', {
                onclick: this._isLoading ? null : () => {
                  this._selectedRow = rowData
                  m.redraw()
                }
              }, this._tableHead.map(column => {
                const key = column.link
                if (key === 'delete') {
                  return m('td', m('button.btn.btn-outline-danger', {
                    onclick: (e) => {
                      if (this._isLoading) return
                      e.stopPropagation()
                      this.deleteModule(rowData)
                    }
                  }, m('i.fas.fa-trash-alt')))
                }
                let value = rowData[key]
                if (key === 'access_points_in_use') {
                  value = this._accessPoints.filter(ap => ap.mode === rowData.id).length || 'Нет'
                } else if (key === 'access_point_type') {
                  value = this._accessPointsTypesMap[value] || value || 'Нет'
                } else {
                  value = value || 'Нет'
                }
                return m('td', { style: { 'vertical-align': 'middle' } }, value)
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
                  if (this._isLoading) return
                  event.stopPropagation()
                  event.target.nextElementSibling.click()
                }
              }, this._isLoading ? 'Загрузка...' : 'Установить новый алгоритм'),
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
    const relatedAccessPoints = this._accessPoints.filter(point => point.mode === rowData.id)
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
                m('h5', `${this._accessPointsTypesMap[rowData.access_point_type] || rowData.access_point_type}: ${rowData.name}`)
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
            /* m('h6', { style: { 'font-weight': 'bold', 'padding-top': '10px' } }, 'Дополнительные параметры:'),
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
                  m('td', param.title),
                  m('td', param.type),
                  m('td', param.default),
                ])))
              ])
              : m('p', 'Отсутствуют'), */
            m('h6', { style: { 'font-weight': 'bold', 'padding-top': '10px' } }, 'Точки прохода, использующие алгоритм:'),
            relatedAccessPoints.length > 0
              ? m('.list-group', relatedAccessPoints.map(point => m('a.list-group-item', { href: `/skd/access_points?point=${point.uuid}`, oncreate: m.route.link, target: '_blank' }, point.name)))
              : m('p', 'Отсутствуют')
          ])
        ])
      ])
    ])
  }

  async handleFileUpload(event) {
    const file = event.target.files[0]
    if (file) {
      this._isLoading = true
      try {
        const jsonData = await this.readFileAsJSON(file)
        await SkdModuleModel.uploadModule(jsonData)
        await this.loadData()
      } catch (err) {
        this._errorMessage = err.message || 'Неизвестная ошибка'
      }
      this._isLoading = false
    }
    event.target.value = ''
  }

  async deleteModule(rowData) {
    try {
      const relatedAccessPoints = this._accessPoints.filter(point => point.mode === rowData.id)
      if (relatedAccessPoints.length > 0) {
        throw new Error('Алгоритм связан с точками прохода! Перед удалением модуля удалите связи с ним в точках прохода! Если связи удалены, а вы по прежнему видите эту надпись - обновите страницу (F5)')
      }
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
