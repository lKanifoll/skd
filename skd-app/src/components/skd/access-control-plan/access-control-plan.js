import m from 'mithril'
import BasicComponent from '../../common/basic-component'

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()

    this.componentName_ = 'access_control_plan'
    this.componentPath_ = '/skd/access_control_plan/:uuid'

    const tag = m.route.param('uuid')
    let [, floorName, buildingName] = tag.split(':')

    if (floorName) {
      floorName = `Этаж ${floorName}`
    } else {
      floorName = 'Без этажа'
    }
    if (!buildingName) { buildingName = 'Вне здания' }
    this.floorName_ = floorName
    this.buildingName_ = buildingName
  }

  oninit() {
    super.oninit()
  }

  createHeader() {
    return m('', [
      m('.d-flex.justify-content-between.align-items-center.mx-4', [
        m('.d-flex.justify-content-between.align-items-center', [
          m('.h2.font-weight-bold', this.buildingName_),
          m('.h2.font-weight-bold', `, ${this.floorName_}`)
        ]),
        m('.text-secondary.font-weight-bold', {
          href: '/skd/access_control_plan',
          oncreate: m.route.link,
          style: { cursor: 'pointer' }
        }, 'Назад')
      ]),

      m('.dropdown-divider.mb-4'),
    ])
  }

  componentView() {
    return m('.row', [
      m('.col-12', [
        this.createHeader()
      ])
    ])
  }
}

export default AccessControlPlan
