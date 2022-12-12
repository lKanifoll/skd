import m from 'mithril'
import AccessPoints from './access-points'
import AccessPointListHeader from './header/header'
import NewPoint from './points/new-point/new-point'

export default class AccessPointListV2 {
  constructor() {
    this.points = []
    this.pointsData = {}

    // Объект this.elements отвечает за то, какие элементы будут отображены в данный момент
    // При его редактировании происходит изменение видимости блоков методом this.showElements() в onupdate
    this.elements = {
      mode: 'table', // определяет, какой элемент/элементы будут отображены
      point: '', // Если mode point, то здесь будет записан uuid точки
      points: [], // Если mode points, то здесь будут записаны uuids точкек (если список пустой, покажет все точки)
      filter: false // Если фильтр true, то отобразим блок filter и точки исходя из данных в this.filter
    } // Элементы, которые нужно показать после перерисовки
    this.filter = {
      name: [], // В имени будет всегда только одно значение (массив, чтобы унифицировать алгоритм перебора объекта)
      type: [],
    }

    this.newPoint = new NewPoint()
  }

  async onupdate() {
    this.showElements()
  }

  async oncreate() {
    this.points = await AccessPoints.getAccessPoints()
    // TODO сделать this.pointsData, чтобы для фильтров иметь данные
    // this.pointsData = await AccessPoints.getAccessPointsData()
    // console.log('AccessPointList this.pointsData', this.pointsData)
    // this.newPoint = new NewPoint()
  }

  /**
   Show current elements -> this.elements
   */
  changeShownElements(data) {
    for (const key in data) {
      this.elements[key] = data[key]
    }
  }

  // Метод, который определяет, какой тип элементов будет показан таблица, точка или список точек
  showElements() {
    if (this.elements.mode === 'table') this.modeShowTable()
    if (this.elements.mode === 'points') this.modeShowPoints()
    if (this.elements.mode === 'point') this.modeShowPoint()
    if (this.elements.mode === 'newPoint') this.modeNewPoint()
    // Поработать с логикой фильтра, когда его включать
    if (this.elements.mode === 'filter') this.showFilter()
  }

  hideAllPoints() {
    const points = document.querySelectorAll('.access-point')
    if ((points || []).length) points.forEach(point => point.style.display = 'none')
  }

  showAllPoints() {
    const points = document.querySelectorAll('.access-point')
    if ((points || []).length) points.forEach(point => point.style.display = 'flex')
  }

  hideTable() {
    const table = document.querySelector('.access-points-table')
    if (table) table.style.display = 'none'
  }

  showTable() {
    const table = document.querySelector('.access-points-table')
    if (table) table.style.display = 'flex'
  }

  showNewPoint() {
    const element = document.querySelector('.access-points-new').querySelector('.access-point')
    if (element) element.style.display = 'flex'
  }

  modeShowTable() {
    this.hideAllPoints()
    this.showTable()
  }

  modeShowPoints() {
    this.hideTable()
    this.hideAllPoints()
    for (const key of this.elements.points) {
      const point = document.getElementById(this.elements[key])
      if (point) point.style.display = 'flex'
    }

    if (!this.elements.points.length) this.showAllPoints()
  }

  modeShowPoint() {
    this.hideTable()
    const point = document.getElementById(`access-point:${this.elements.point}`)
    if (point) point.style.display = 'flex'
  }

  modeNewPoint() {
    this.hideTable()
    this.hideAllPoints()
    this.showNewPoint()
  }

  showFilter() {

  }
  /** ********* */

  /**
   Points and data points methods
   */
  getPointsData() {
    return this.pointsData
  }

  // Обновляет данные this.pointsData, собирая их со всех точек, чтобы после передать их в фильтр для создания фильтров
  // Данные не хранятся в редисе, поэтому собираем их со всех точек на клиенте
  updatePointsData(data) {
    // console.log('updatePointsData', data)
    // TODO добавить данные в фильтр, посмотреть в сторону замены имени поинтсдата на фильтрдата
    this.pointsData = data
  }

  // Принудительное обновление всех точек после их редактирования
  async reloadPoints() {
    this.points = await AccessPoints.getAccessPoints()
    m.redraw()
  }
  /** ********* */

  componentAccessPointsTable() {
    return m('div', { class: 'access-points-table' },
      m('table.table.table-bordered.shadow', { access_points_table: true }, [
        m('thead', [
          m('tr', [
            m('th', '#'),
            m('th', 'Имя'),
            m('th', 'Тип'),
            m('th', 'Уровень привилегий'),
            m('th', 'Здание'),
            m('th', 'Этаж'),
            m('th', 'Зона'),
            m('th', 'Территория А'),
            m('th', 'ЗК'),
            m('th', 'Территория В')
          ])
        ]),
        m('tbody', { style: 'cursor: pointer' }, this.points.map((point, index) => point.createPointInTable(point, index)))
      ]))
  }

  componentHeader() {
    return m(AccessPointListHeader, { elements: this.elements, reloadPoints: () => this.reloadPoints(), changeShownElements: data => this.changeShownElements(data) })
  }

  componentFilter() {

  }

  componentNewPoint() {
    return m(this.newPoint, {
      pointsData: this.pointsData,
      getPointsData: () => this.getPointsData(),
      reloadPoints: () => this.reloadPoints(),
      updatePointsData: data => { this.updatePointsData(data) },
      changeShownElements: data => this.changeShownElements(data)
    })
  }

  componentAccessPoints() {
    return m('div', { class: 'access-points-list' }, [this.points.map(point => m(point,
      {
        reloadPoints: () => this.reloadPoints(),
        updatePointsData: data => { this.updatePointsData(data) },
        changeShownElements: data => this.changeShownElements(data)
      }))])
  }

  view() {
    return m('div', { class: 'access-points' }, [
      this.componentHeader(),
      this.componentFilter(),
      this.componentAccessPoints(),
      this.componentAccessPointsTable(),
      this.componentNewPoint()
    ])
  }
}
