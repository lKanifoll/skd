import m from 'mithril'
import genUuid from 'uuid/v1'
import AccessPoint from './access-point'

class NewAccessPoint extends AccessPoint {
  oninit(vnode) {
    this.vnode.getPointsData = vnode.attrs.getPointsData // Нужно получить списк имен всех точек
    this.vnode.reloadPoints = vnode.attrs.reloadPoints
    this.vnode.changeShownElements = vnode.attrs.changeShownElements
  }

  hideNewPointBlock(event = false) {
    const element = document.querySelector('.access-points-new-point')
    if (!event && element) {
      element.style.display = 'none'
      return
    }
    if (element && (event.target.classList.contains('access-points-new-point') || event.target.classList.contains('fa-times'))) {
      element.style.display = 'none'
      this.clearNewPoint()
    }
  }

  setNewPointDefaultValues() {
    // const point_properties = this.point_properties[this.point.type]
    const point_property_list = this.point_models[this.point.type].default_property_list
    for (const key of point_property_list) {
      if (!this.point[key]) this.point[key] = this.default_values[key]
    }
    delete this.point.new_point
  }

  clearNewPoint() {
    this.point = {
      uuid: genUuid(),
      type: 'single',
      name: `Новая точка прохода: ${genUuid()}`,
      privilege: 1,
      state: 'NORMAL'
    }
  }

  view() {
    return m('.access-points-new-point', {
      onmousedown: event => {
        this.hideNewPointBlock(event)
      }
    },
    m('.access-points-new-point__block', [
      m('.access-point__header.access-point__header--row', [
        m('h5.access-point__header-name', 'Новая точка прохода'),
        this.html({ method: 'hideNewPointBlock', class: 'button btn btn-outline-dark fas fa-times', html: 'html_btn_icon' })
      ]),
      m('.access-points-new-point__content', [
        this.html({
          name: 'Имя', key: 'name', html: 'html_input_string', placeholder: 'Имя точки'
        }),
        this.html({ name: 'Тип', value: 'type', html: 'html_types' }),
        this.html({
          name: 'Режим работы', value: 'state', property: 'states', html: 'html_custom_select'
        }),
        this.html({
          name: 'Уровень привилегий', key: 'privilege', type: 'integer', html: 'html_input_integer', placeholder: '0'
        }),
        this.html({
          text: 'Создать', method: 'createNewPoint', class: 'button btn btn-outline-success btn-large width-100 margin-top-10', html: 'html_btn'
        }),
      ])
    ]))
  }
}

export default NewAccessPoint
