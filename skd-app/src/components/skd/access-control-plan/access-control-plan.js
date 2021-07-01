import m from 'mithril'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import AccessControlPlanUtils from './utils'
import AccessPointState from './access-point-state'
import SelectInput from '../../common/controls/select-input'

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
      floorName = AccessControlPlanUtils.getNoFloorName()
    }
    if (!buildingName) { buildingName = AccessControlPlanUtils.getNoBuildingName() }
    this.floorName_ = floorName
    this.buildingName_ = buildingName

    this.mBuildings_ = new Map()
    this.points_ = []
    this.pointStateOptions_ = AccessPointState.getEditableStateNames().map(value => ({
      value,
      name: AccessPointState.getRuName(value)
    }))
    this.img_ = ''
  }

  oninit() {
    super.oninit()
    AccessPointsFactory.loadAll()
      .then(points => {
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points)
        const building = this.mBuildings_.get(this.buildingName_)

        const currentPoints = building.mFloors.get(this.floorName_)?.accessPoints || []

        const currentPointsNoFloor = building.mFloors
          .get(AccessControlPlanUtils.getNoFloorName())
          ?.accessPoints
          .filter(pointUuid => currentPoints.every(uuid => uuid !== pointUuid))

        const noBuildingPoints = []
        this.mBuildings_
          .get(AccessControlPlanUtils.getNoBuildingName())
          ?.mFloors.forEach(floor => {
            floor.accessPoints.forEach(pointUuid => {
              if (currentPoints.every(uuid => uuid !== pointUuid) && currentPointsNoFloor.every(uuid => uuid !== pointUuid)) {
                noBuildingPoints.push(pointUuid)
              }
            })
          })

        const pointsUuid = [...currentPoints, ...currentPointsNoFloor, ...noBuildingPoints]
        this.points_ = pointsUuid.map(uuid => points.find(point => point.uuid === uuid))
      })
      // .catch(err => {
      //   this.onError(err)
      // })
  }

  createMenu() {
    return m('.card', { style: { right: 0, width: '30vw', height: '75vh' } }, [
      m('.card-body.overflow-auto-y', [
        this.points_.map(point => m('.card.p-3.mb-3.flex-column', [
          m('.h6', point.name),
          m('.d-flex.mx-2', [
            m('button.btn.btn-outline-dark.d-flex.align-items-center.p-0.px-2.mr-2', { type: 'button' }, m('i.fas.fa-map-marker-alt.font-size-24')),
            m(SelectInput, {
              options: this.pointStateOptions_,
              model: point,
              model_prop: 'state',
              css_style: { borderRadius: '0.25rem' }
            })
          ])
        ]))
      ])
    ])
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

  createUploader() {
    return m('', [
      m('button.btn.btn-outline-success', {
        type: 'button',
        // onclick: () => { console.log('I\'m need IMG!!!!!11') },
      }, 'Загрузить изображение'),
      // m('label', { for: 'myImgUploader' }, [
      //   'Выберите изображение'
      // ]),
      // m('input', { id: 'myImgUploader', type: 'file' })
    ])
  }

  componentView() {
    return m('.row', [
      m('.col-12', [
        this.createHeader(),
        this.img_
          ? m('', [
            m('.position-absolute', { style: { marginRight: '15px' } }, this.createMenu())
          ])
          : m('.d-flex.justify-content-between', [
            m('.d-flex.align-items-center.justify-content-center.flex-grow-1', this.createUploader()),
            this.createMenu()
          ])
      ])
    ])
  }
}

export default AccessControlPlan
