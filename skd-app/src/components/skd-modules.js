import m from 'mithril'

export default class SkdModules {
  componentSkdModulesTable() {
    return m('div', { class: 'skd-modules-table' },
      m('table.table.table-bordered.shadow', { access_points_table: true }, [
        m('thead', [
          m('tr', [
            m('th', 'Имя'),
            m('th', 'Тип'),
            m('th', 'Доп. параметры'),
            m('th', 'Точки прохода'),
            m('th', 'Версия')
          ])
        ]),
        m('tbody', [
          m('tr', 'Нет данных для отображения')
        ])
      ]))
  }

  view() {
    return m('div', { class: 'skd-modules' }, [
      this.componentSkdModulesTable(),
    ])
  }
}
