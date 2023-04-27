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
      { name: 'Описание', link: 'module_description' }
    ]
    this._data = []
    this.loadData()
  }

  async loadData() {
    try {
      this._data = await SkdModuleModel.fetchAll()
      return m.redraw()
    } catch (err) { return err }
  }

  componentSkdModulesTable() {
    return m('div', { class: 'skd-modules-table' },
      m('table.table.table-bordered.shadow', { access_points_table: true }, [
        m('thead', [
          m('tr', this._tableHead.map((item) => m('th', item.name)))
        ]),
        m('tbody', { style: 'cursor: pointer' }, [
          // Проверьте, что данные загружены, иначе отобразите индикатор загрузки
          this._data
            ? this._data.map(rowData => m('tr', {
              onclick: () => {
                // обработка клика на строку таблицы
              }
            }, this._tableHead.map(column => {
              const key = column.link
              let value = rowData[key] || 'Нет'
              if (Array.isArray(value)) {
                value = value.length
              }
              return m('td', value)
            })))
            : m('tr', { class: 'text-center' }, [
              m('td', { colspan: 6 }, 'Загрузка данных...')
            ]),
          m('tr', {
            onclick: event => { event.stopPropagation() }
          }, [
            m('th.text-center', { colspan: 6 }, [
              m('span', {
                style: 'cursor: pointer;',
                onclick: event => {
                  event.stopPropagation()
                  event.target.nextElementSibling.click()
                }
              }, 'Установить новый алгоритм'),
              m('input[type=file]', {
                accept: 'application/json', // Принимать только JSON файлы
                style: 'display: none;', // Скрыть стандартный вид input
                onchange: event => this.handleFileUpload(event)
              })
            ])
          ])
        ])
      ]))
  }

  async handleFileUpload(event) {
    const file = event.target.files[0]
    if (file) {
      const jsonData = await this.readFileAsJSON(file)
      await SkdModuleModel.uploadModule(jsonData)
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
      this.componentSkdModulesTable(),
    ])
  }
}
