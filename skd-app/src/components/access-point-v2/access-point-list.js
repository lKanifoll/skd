import m from 'mithril'
import AccessPointListHeader from './header/header'
import NewAccessPoint from './new-access-point'

// import SingleAccessPoint from './delete points/single-access-point'
// import DoubleAccessPoint from './delete points/double-access-point'
// import TurnstileAccessPoint from './delete points/turnstile-access-point'
// import TurnstileWithCardBoxAccessPoint from './delete points/turnstile-with-card-box-access-point'
// import MantrapAccessPoint from './delete points/mantrap-access-point'
// import BarrierAccessPoint from './delete points/barrier-access-point'
// import LiftAccessPoint from './delete points/lift-access-point'

import AccessPoint from './access-point'

import AccessPointListModel from '../../models/access-point-list/access-point-list'

export default class AccessPointList extends AccessPointListModel {
  // get points() {
  //   return {
  //     single: SingleAccessPoint,
  //     double: DoubleAccessPoint,
  //     turnstile: TurnstileAccessPoint,
  //     turnstile_with_card_box: TurnstileWithCardBoxAccessPoint,
  //     mantrap: MantrapAccessPoint,
  //     barrier: BarrierAccessPoint,
  //     lift: LiftAccessPoint,
  //   }
  // }

  constructor() {
    super()
    this.point_list = []
    this.points_data = {}
    this.new_point = new NewAccessPoint()

    this.points = {}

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

    this.$access_point = '.access-point'
    this.$new_access_point = '.access-points-new'
    this.$access_points_table = '.access-points-table'
  }

  async onupdate() {
    this.showElements()
  }

  async oncreate() {
    await this.loadPoints()
    // TODO сделать this.points_data, чтобы для фильтров иметь данные
    // this.points_data = await AccessPoints.getAccessPointsData()
    // console.log('AccessPointList this.points_data', this.points_data)
    // this.new_point = new NewPoint()
  }

  /** TODO ******************************************************************************* */

  async getAccessPointList() {
    const points = await AccessPointListModel.loadAll().catch(err => err) // TODO сделать добавление ошибки в логи ошибок и вывод сообщения
    if (!points) return [] // TODO сделать проверку на false, которую добавить в catch
    // pointsData -> получаем общие данные со всех точек для списков выбора значений(controllers, terra, devices)
    const pointsData = await AccessPointListModel.getPointsData(points)
    return points.map(point => new AccessPoint(point, pointsData))
  }

  // createAccessPoint(point, pointsData) {
  //   const AccessPoint = this.points[point.type]
  //   return new AccessPoint(point, pointsData)
  // }

  // createAccessPoint(point, pointsData) {
  //   // const AccessPointTyped = this.points[point.type]
  //   return new AccessPoint(point, pointsData)
  // }

  /** ******************************************************************************* */

  /**
   Points and data points methods
   */
  getPointsData() {
    return this.points_data
  }

  // Обновляет данные this.points_data, собирая их со всех точек, чтобы после передать их в фильтр для создания фильтров
  // Данные не хранятся в редисе, поэтому собираем их со всех точек на клиенте
  updatePointsData(data) {
    // console.log('updatePointsData', data)
    // TODO добавить данные в фильтр, посмотреть в сторону замены имени поинтсдата на фильтрдата
    this.points_data = data
  }

  async loadPoints() {
    // this.point_list = await AccessPoints.getAccessPoints()
    this.point_list = await this.getAccessPointList()
    this.point_list.forEach(point => { this.points[point.uuid] = point })
  }

  // Принудительное обновление всех точек после их редактирования
  async reloadPoints() {
    await this.loadPoints()
    m.redraw()
  }
  /** ********* */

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

  hidePoints() {
    const points = document.querySelectorAll(this.$access_point)
    if ((points || []).length) points.forEach(point => { point.style.display = 'none' })
  }

  showAllPoints() {
    const points = document.querySelectorAll(this.$access_point)
    if ((points || []).length) points.forEach(point => { point.style.display = 'flex' })
  }

  hideTable() {
    const table = document.querySelector(this.$access_points_table)
    if (table) table.style.display = 'none'
  }

  showTable() {
    const table = document.querySelector(this.$access_points_table)
    if (table) table.style.display = 'flex'
  }

  showNewPoint() {
    const element = document.querySelector(this.$new_access_point).querySelector(this.$access_point)
    if (element) element.style.display = 'flex'
  }

  modeShowTable() {
    this.hidePoints()
    this.showTable()
  }

  modeShowPoints() {
    this.hideTable()
    this.hidePoints()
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
    this.hidePoints()
    this.showNewPoint()
  }

  showFilter() {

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
        // m('tbody', { style: 'cursor: pointer' }, this.point_list.map((point, index) => point.createPointInTable(point, index)))
        m('tbody', { style: 'cursor: pointer' }, this.point_list.map((point, index) => m(point.createPointInTable(point, {
          index, createAccessPoint: data => this.createAccessPoint(data)
        }))))
      ]))
  }

  componentHeader() {
    return m(AccessPointListHeader, {
      elements: this.elements, createAccessPoint: data => this.createAccessPoint(data), reloadPoints: () => this.reloadPoints(), changeShownElements: data => this.changeShownElements(data)
    })
  }

  componentFilter() {

  }

  componentNewAccessPoint() {
    return m(this.new_point, {
      pointsData: this.points_data,
      getPointsData: () => this.getPointsData(),
      reloadPoints: () => this.reloadPoints(),
      updatePointsData: data => { this.updatePointsData(data) },
      changeShownElements: data => this.changeShownElements(data)
    })
  }

  componentAccessPoint(uuid) {
    const point = this.points[uuid]

    return {
      view(uuid) {
        m(point,
          {
            reloadPoints: () => this.reloadPoints(),
            updatePointsData: data => { this.updatePointsData(data) },
            changeShownElements: data => this.changeShownElements(data),
            createAccessPoint: data => this.createAccessPoint(data),
          })
      }
    }
  }

  createAccessPoint(uuid) {
    console.log('createAccessPoint uuid', uuid)
    // const point = this.points[uuid]
    //
    // const component_point = m(point,
    //   {
    //     reloadPoints: () => this.reloadPoints(),
    //     updatePointsData: data => { this.updatePointsData(data) },
    //     changeShownElements: data => this.changeShownElements(data)
    //   })

    const point_list = document.querySelector('.access-points-list')

    m.render(point_list, this.componentAccessPoint(uuid))
  }

  componentAccessPoints() {
    return m('div', { class: 'access-points-list' })
    //   [this.point_list.map(point => m(point,
    // {
    //   reloadPoints: () => this.reloadPoints(),
    //   updatePointsData: data => { this.updatePointsData(data) },
    //   changeShownElements: data => this.changeShownElements(data)
    // }))])
  }

  view() {
    // TODO попробовать разделить показ одной точки и всех, чтобы уменьшить нагрузку при редактировании
    // TODO сделать раздельный показ точек таблицы и списка (не факт, что получится, но подумать над этим)

    // TODO удалять все элементы в DOM через delete после открытия одной из точек в списке
    return m('div', { class: 'access-points' }, [
      this.componentHeader(),
      this.componentFilter(),
      this.componentAccessPoints(),
      this.componentAccessPointsTable(),
      this.componentNewAccessPoint()
    ])
  }
}
