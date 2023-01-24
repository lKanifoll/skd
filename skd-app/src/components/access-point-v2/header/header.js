import m from 'mithril'

export default class AccessPointListHeader {
  constructor() {
    this.vnode = {}
  }

  oninit(vnode) {
    this.vnode.elements = vnode.attrs.elements
    this.vnode.reloadPoints = vnode.attrs.reloadPoints
    this.vnode.changeShownElements = vnode.attrs.changeShownElements
  }

  async oncreate() {
    this.showHeaderForTable()
    const mode = this.getAccessPointsMode('table')
    console.log(mode)
    this.vnode.changeShownElements({ mode })
  }

  onupdate() {
    this.showHeader(this.vnode.elements)
  }

  setAccessPointsMode(mode) {
    localStorage.setItem('access_points_view_mode', JSON.stringify(mode))
  }

  getAccessPointsMode(result = false) {
    return JSON.parse(localStorage.getItem('access_points_view_mode')) || result
  }

  showHeader(elements) {
    if (elements.mode === 'table' || elements.mode === 'points') this.showHeaderForTable()
    if (elements.mode === 'point') this.showHeaderForPoint()
  }

  showHeaderForTable() {
    const elements = document.querySelectorAll('.access-points__header')
    const header = document.querySelector('.access-points__header-table')
    if ((elements || []).length) elements.forEach(element => { element.style.display = 'none' })
    if (header) header.style.display = 'flex'
  }

  showHeaderForPoint() {
    const elements = document.querySelectorAll('.access-points__header')
    const header = document.querySelector('.access-points__header-point')
    if ((elements || []).length) elements.forEach(element => { element.style.display = 'none' })
    if (header) header.style.display = 'flex'
  }

  showNewPoint() {
    const element = document.querySelector('.access-points-new-point')
    if (element) element.style.display = 'flex'
  }

  componentBtnFilter() {
    return m('button', {
      class: 'btn-dark',
      onclick: () => {
        // this.btnFilterActions()
      }
    }, 'Фильтр')
  }

  componentBtnNewPoint() {
    return m('button', {
      class: 'btn-green',
      onclick: () => {
        // this.vnode.changeShownElements({ mode: 'newPoint' })
        this.showNewPoint()
      }
    }, 'Создать новую точку')
  }

  componentBtnBackToTable() {
    return m('button', {
      class: 'btn-dark',
      onclick: async () => {
        // this.showDefaultHeader()
        this.vnode.reloadPoints()
        this.vnode.changeShownElements({ mode: 'table' })
      }
    }, 'Вернуться к списку точек')
  }

  componentBtnSwitchTableToPoints() {
    return m('button', {
      class: 'btn-dark',
      onclick: async () => {
        const mode = this.vnode.elements.mode === 'table' ? 'points' : 'table'
        this.vnode.changeShownElements({ mode })
        this.setAccessPointsMode(mode)
        console.log('this.getAccessPointsMode()', this.getAccessPointsMode())
      }
    }, m('i.fa.fa-table'))
  }

  componentHeaderForTable() {
    return m('div', { class: 'access-points__header access-points__header-table' }, [
      m('div', { style: 'display: flex; gap: 10px;' }, [this.componentBtnSwitchTableToPoints(), this.componentBtnFilter()]),
      this.componentBtnNewPoint(),
    ])
  }

  componentHeaderForPoints() {

  }

  componentHeaderForPoint() {
    return m('div', { class: 'access-points__header access-points__header-point' }, [
      this.componentBtnBackToTable()
    ])
  }

  view() {
    return m('div', { class: 'access-points__headers' }, [
      this.componentHeaderForTable(),
      this.componentHeaderForPoints(), // Возможно points не надо из-за совпадения с table и изменить на default
      this.componentHeaderForPoint(),
    ])
  }
}
