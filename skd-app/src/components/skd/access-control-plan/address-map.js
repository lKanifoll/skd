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

    this.mBuildings_ = new Map()
    this.mPlans_ = new Map()
    this.sPlanPoints_ = new Set()
    this.mPoints_ = new Map()

    this.isLoading_ = false
  }

  oninit() {
    this.isLoading_ = true
    super.oninit()
    let planModels
    const sPoints = this.sPlanPoints_
    const mPlans = this.mPlans_

    AccessControlPlanModel.loadAll()
      .then(plans => {
        planModels = plans
        return AccessPointsFactory.loadAll()
      })
      .then(async points => {
        await this.updatePlans(points, planModels)

        /** Set collection with selected points. Using for filter */
        mPlans.forEach(model => {
          model.mMarkers.forEach(marker => {
            sPoints.add(marker.pointUuid)
          })
        })
        /** set new building structure with filter */
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points, { filterFunc: this.filterPoint.bind(this) })
        /** add plan uuids for routing */
        mPlans.forEach(model => {
          const building = this.mBuildings_.get(model.building)
          const floor = building.mFloors.get(model.floor)
          floor.planUuid = model.uuid
          if (!building.planUuids) { building.planUuids = [model.uuid] } else { building.planUuids.push(model.uuid) }
        })

        this.isLoading_ = false
        m.redraw()
      })
      .catch(err => {
        this.isLoading_ = false
        this.onError(err)
      })
  }

  async updatePlans(points, planModels) {
    const mPoints = this.mPoints_
    const mPlanModels = this.mPlans_
    this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points, {
      pointsIterationCb: (point) => { mPoints.set(point.uuid, point) }
    })

    const mBuildings = this.mBuildings_
    const promisesArr = []

    planModels.forEach(planModel => {
      const building = mBuildings.get(planModel.building)
      if (building) {
        const floor = building.mFloors.get(planModel.floor)
        if (floor) {
          floor.planUuid = planModel.uuid
          if (building.planUuids) { building.planUuids.push(planModel.uuid) } else { building.planUuids = [planModel.uuid] }

          /** Are markers still in this plan checking */
          let shouldPlanUpdate = false
          planModel.mMarkers.forEach(marker => {
            const point = mPoints.get(marker.pointUuid)
            const tags = point.tags
            if (!tags.length) { tags.push('') }

            tags.forEach(tag => {
              const [, floorNum, buildingName] = tag.split(':')
              const tagBuildingName = buildingName === '' ? AccessControlPlanUtils.getNoBuildingName() : buildingName
              const tagFloorName = floorNum === '' ? AccessControlPlanUtils.getNoFloorName() : `Этаж ${floorNum}`

              if (tagBuildingName !== planModel.building || tagFloorName !== planModel.floor) {
                planModel.deleteMarker(point.uuid)
                shouldPlanUpdate = true
              }
            })
          })
          if (shouldPlanUpdate) { promisesArr.push(planModel.save()) }

          mPlanModels.set(planModel.uuid, planModel)
        } else {
          promisesArr.push(planModel.delete())
        }
      } else {
        promisesArr.push(planModel.delete())
      }
    })

    mBuildings.forEach((building, buildingName) => {
      building.mFloors.forEach((floor, floorName) => {
        if (!floor.planUuid) {
          const newPlan = new AccessControlPlanModel({ building: buildingName, floor: floorName })
          promisesArr.push(newPlan.create())
          floor.planUuid = newPlan.uuid
          if (building.planUuids) { building.planUuids.push(newPlan.uuid) } else { building.planUuids = [newPlan.uuid] }
          mPlanModels.set(newPlan.uuid, newPlan)
        }
        floor.isHovered = false
      })
      building.isOpen = false
    })

    await Promise.all(promisesArr)
      .catch(err => {
        // TODO придумать другую обработку 404 ошибки
        // eslint-disable-next-line no-console
        if (err.status === 404) { console.info(`Most likely this is ok. ${err.status} ${err}`) }
      })
  }

  filterPoint(point) {
    return this.sPlanPoints_.has(point.uuid)
  }

  handleBuildingClick(e, building) {
    ExpandArrow.handleExpand(e)
    building.isOpen = !building.isOpen
  }

  createBuilding([buildingName, building]) {
    const id = `building-${buildingName}`
    const priorityName = building.state.names[0]
    const colorName = priorityName ? AccessPointState.getColorName(priorityName) : 'secondary'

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
    const priorityName = floor.state.names[0]
    const colorName = priorityName ? AccessPointState.getColorName(priorityName) : 'secondary'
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
