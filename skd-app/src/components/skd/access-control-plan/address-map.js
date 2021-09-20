import m from 'mithril'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import ExpandArrow from '../../common/graphic-elements/expand-arrow'
import AccessPointState from './access-point-state'
import AccessControlPlanUtils from './utils'
import AccessControlPlanModel from '../../../models/access-control-plan/access-control-plan'

class AddressMap extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'address_map'
    this.componentPath_ = '/skd/access_control_plans'

    this.points_ = []
    this.mBuildings_ = new Map()
    this.mPlanModels_ = new Map()

    this.isLoading_ = false
  }

  oninit() {
    this.isLoading_ = true
    super.oninit()

    AccessPointsFactory.loadAll()
      .then(points => {
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points)
        return AccessControlPlanModel.loadAll()
      })
      .then(planModels => {
        const mBuildings = this.mBuildings_
        const mPlanModels = this.mPlanModels_

        planModels.forEach(planModel => {
          const building = mBuildings.get(planModel.building)
          if (building) {
            const floor = building.mFloors.get(planModel.floor)
            if (floor) {
              floor.planUuid = planModel.uuid
              if (building.planUuids) { building.planUuids.push(planModel.uuid) } else { building.planUuids = [planModel.uuid] }
              mPlanModels.set(planModel.uuid, planModel)
            } else {
              planModel.delete()
            }
          } else {
            planModel.delete()
          }
        })

        mBuildings.forEach((building, buildingName) => {
          building.mFloors.forEach((floor, floorName) => {
            if (!floor.planUuid) {
              const newPlan = new AccessControlPlanModel({ building: buildingName, floor: floorName })
              newPlan.create()
              floor.planUuid = newPlan.uuid
            }
            floor.isHovered = false
          })
          building.isOpen = false
        })

        this.isLoading_ = false
      })
      .catch(err => {
        this.isLoading_ = false
        this.onError(err)
      })
  }

  handleBuildingClick(e, building) {
    ExpandArrow.handleExpand(e)
    building.isOpen = !building.isOpen
  }

  createBuilding([buildingName, building]) {
    const id = `building-${buildingName}`
    const colorName = AccessPointState.getColorName(building.state.names[0])

    return m(`#logAccordion${id}.card.border-${colorName}.mb-4`, [
      // header
      m(
        `#headingOne${id}.row.card-body.form-inline.align-items-center.mr-2[data-toggle=collapse][data-target=#collapseLogAccordion${id}][aria-expanded=${building.isOpen}][aria-controls=collapseLogAccordion${id}]`,
        {
          onclick: e => this.handleBuildingClick(e, building),
          style: { cursor: 'pointer' },
        },
        [
          m('.d-flex.align-items-center.col-md-3.col-sm-auto', [
            m(`.text-${colorName}.mr-2.mb-2`, m(ExpandArrow, { isExpanded: building.isOpen })),
            m('.h4.text-break', buildingName)
          ]),
          this.createAccessPointStateBar(building.state)
        ]
      ),

      // body
      m(
        `#collapseLogAccordion${id}.collapse.card-body.pt-0${building.isOpen ? '.show' : ''}[aria-labelledby=headingOne][data-parent=#logAccordion${id}]`,
        Array.from(building.mFloors).map(floorArr => this.createFloor(floorArr))
      ),
    ])
  }

  createFloor([floorName, floor]) {
    const colorName = AccessPointState.getColorName(floor.state.names[0])
    const tag = floor.tags[0] || 'noBuildingNoFloor'

    return m(`.card.flex-row.align-items-center.border-${colorName}${floor.isHovered ? '.bg-light' : ''}.p-3.mb-3#${tag}`, {
      style: { cursor: 'pointer' },
      onmouseenter: () => { floor.isHovered = true },
      onmouseleave: () => { floor.isHovered = false },
      onclick: () => { m.route.set(`${this.componentPath_}/${floor.planUuid}`) }
    }, [
      m('.col-md-2.col-sm-auto.align-items-center', [
        m('.h5', floorName)
      ]),
      this.createAccessPointStateBar(floor.state)
    ])
  }

  createAccessPointStateBar(areaState) {
    return m('.col.d-flex.align-items-center.flex-wrap', [
      areaState.names.map((stateName, i) => m('.mb-2.mr-3', [
        m(
          `.badge.font-size-13.py-2${i === 0 ? AccessPointState.getStyleClass(stateName) : '.badge-secondary'}`,
          m('.d-flex.align-items-center', [
            AccessPointState.getStateIcon(stateName, { color: '#FFF', size: 'Small' }),
            m('.ml-2', `${AccessPointState.getRuName(stateName)} ${areaState[stateName].length}`)
          ])
        )
      ]))
    ])
  }

  componentView() {
    return m('.row', [
      this.isLoading_
        ? m('.d-flex.align-items-center.justify-content-center.w-100', { style: 'height: 50vh' }, m('.spinner-grow.text-secondary'))
        : m('.col-11', [
          [...this.mBuildings_].length
            ? [...this.mBuildings_].map((arr) => this.createBuilding(arr))
            : m('.h3.font-weight-bold.position-absolute', { style: { top: '35vh', left: '40%' } }, 'Отсутствуют точки прохода')
        ])
    ])
  }
}

export default AddressMap
