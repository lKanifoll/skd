import m from 'mithril'
import notification from '../../../services/notification'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import ExpandArrow from '../../common/graphic-elements/expand-arrow'
import AccessPointState from './access-point-state'
import AccessControlPlanUtils from './utils'
import AccessControlPlanModel from '../../../models/access-control-plan/access-control-plan'
import CustomDropdown from '../../common/custom-dropdown'

class AddressMap extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'address_map'
    this.componentPath_ = '/skd/access_control_plans'

    this.mBuildings_ = new Map()
    this.mPlans_ = new Map()
    this.mTagToPlanUuid_ = new Map()
    this.sPlanPoints_ = new Set()
    this.mPoints_ = new Map()

    this.contextMenu_ = {
      displayType: '',
      data: {},
      isShown: false
    }
    this.storageKey_ = 'access-control-plan-address-map'
    this.sessionStorage_ = JSON.parse(sessionStorage.getItem(this.storageKey_)) || { buildings: {} }

    this.isLoading_ = false
  }

  oninit() {
    this.isLoading_ = true
    super.oninit()
    let planModels
    let pointModels
    const sPoints = this.sPlanPoints_
    const mPoints = this.mPoints_
    const mTagToPlanUuid = this.mTagToPlanUuid_
    const mPlans = this.mPlans_

    AccessControlPlanModel.loadAll()
      .then(plans => {
        planModels = plans
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        pointModels = points
        return this.updatePlans(points, planModels)
      })
      .then(() => {
        const storage = this.sessionStorage_

        /** Set collection with selected points. Using for filter. Also set mTagToPlanUuid */
        mPlans.forEach(planModel => {
          planModel.mMarkers.forEach(marker => {
            const point = mPoints.get(marker.pointUuid)

            /** set mTagToPlanUuid */
            point.tags.forEach(tag => {
              if (!mTagToPlanUuid.has(tag)) {
                const [, floorNum, buildingName] = tag.split(':')
                const tagBuildingName = !buildingName ? AccessControlPlanUtils.getNoBuildingName() : buildingName
                const tagFloorName = !floorNum ? AccessControlPlanUtils.getNoFloorName() : `Этаж ${floorNum}`

                if (tagBuildingName === planModel.building && tagFloorName === planModel.floor) {
                  mTagToPlanUuid.set(tag, planModel.uuid)
                }
              }
            })
            if (!point.tags.length && !mTagToPlanUuid.has('::')) { mTagToPlanUuid.set('::', planModel.uuid) }

            sPoints.add(marker.pointUuid)
          })
        })

        /** set new building structure with filter */
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(pointModels, { filterFunc: this.filterPoint.bind(this) })
        /** add plan uuids for routing */
        mPlans.forEach(model => {
          const building = this.mBuildings_.get(model.building)
          const floor = building.mFloors.get(model.floor)
          floor.planUuid = model.uuid
          if (!building.planUuids) { building.planUuids = [model.uuid] } else { building.planUuids.push(model.uuid) }
          if (!storage.buildings[model.building]) { storage.buildings[model.building] = { isOpen: false } }
        })

        /** update sessionStorage */
        Object.keys(storage.buildings).forEach(buildingName => {
          if (!this.mBuildings_.has(buildingName)) { delete storage.buildings[buildingName] }
        })
        this.updateSessionStorage()
        /** open accordions if necessary */
        this.mBuildings_.forEach((building, buildingName) => {
          building.isOpen = storage.buildings[buildingName].isOpen
        })

        this.isLoading_ = false
        m.redraw()
      })
      .catch(err => {
        this.isLoading_ = false
        this.onError(err)
      })
  }

  updatePlans(points, planModels) {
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
            const shouldDelete = tags.every(tag => {
              const [, floorNum, buildingName] = tag.split(':')
              const tagBuildingName = !buildingName ? AccessControlPlanUtils.getNoBuildingName() : buildingName
              const tagFloorName = !floorNum ? AccessControlPlanUtils.getNoFloorName() : `Этаж ${floorNum}`

              return (tagBuildingName !== planModel.building || tagFloorName !== planModel.floor)
            })
            if (shouldDelete) {
              planModel.deleteMarker(point.uuid)
              shouldPlanUpdate = true
            }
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

    return Promise.all(promisesArr)
      .catch(err => {
        // TODO придумать другую обработку 404 ошибки
        // eslint-disable-next-line no-console
        if (err.status === 404) { console.info(`Most likely this is ok. ${err.status} ${err}`) }
      })
  }

  updateSessionStorage() {
    sessionStorage.setItem(this.storageKey_, JSON.stringify(this.sessionStorage_))
  }

  filterPoint(point, area, tag) {
    const mPlans = this.mPlans_
    const planUuid = this.mTagToPlanUuid_.get(tag)

    return this.sPlanPoints_.has(point.uuid) && planUuid && mPlans.get(planUuid).mMarkers.has(point.uuid)
  }

  closeContextMenu() {
    const contextMenu = this.contextMenu_

    contextMenu.displayType = ''
    contextMenu.isShown = false
    contextMenu.data = {}
  }

  onToastError(err, dsc = `Ошибка ${err.status} при загрузке данных`) {
    if (err.status === 401) { m.route.set('/login', { redirect: this.componentPath_ ? this.componentPath_ : '/' }); return }
    notification.addError({
      header: dsc,
      body: `${err.message}`,
      isAutoRemove: false
    })
  }

  onBuildingClick(e, building, buildingName) {
    const storage = this.sessionStorage_
    ExpandArrow.handleExpand(e)
    building.isOpen = !building.isOpen
    storage.buildings[buildingName].isOpen = building.isOpen
    this.updateSessionStorage()
  }

  onContextMenu(...args) {
    const [type, data] = args
    const e = args[args.length - 1]

    e.preventDefault()
    e.stopPropagation()
    const contextMenu = this.contextMenu_
    contextMenu.displayType = type
    contextMenu.isShown = true
    contextMenu.data = data || {}
    contextMenu.data.event = e
    m.redraw()
  }

  async onChangePointsState(newState, pointUuidsArr) {
    const mPoints = this.mPoints_
    this.isLoading_ = true

    this.closeContextMenu()

    for (const uuid of pointUuidsArr) {
      const pointModel = mPoints.get(uuid)
      pointModel.state = newState
      await pointModel.save()
        .catch(err => { this.onToastError(err) })
    }

    this.oninit()
  }

  createContextMenu() {
    const contextMenu = this.contextMenu_
    const component = document.querySelector(this.componentName_)
    const rect = component?.parentNode.getBoundingClientRect()
    const e = contextMenu.data.event

    return (
      contextMenu.isShown && m(CustomDropdown, {
        id: 'address-map-dropdown',
        cssStyle: 'top: unset; min-width: 400px;',
        body: this.createContextMenuBody(contextMenu.displayType),
        on_close_cb: this.closeContextMenu.bind(this),
        left: `${e.clientX - rect.left}px`,
        top: `${e.clientY - rect.top}px`
      })
    )
  }

  createContextMenuBody(type) {
    let options = []
    const contextMenu = this.contextMenu_
    const pointUuids = contextMenu.data.pointUuids
    const mPoints = this.mPoints_
    const optStyle = 'li.list-group-item.list-group-item-action.list-group-item-light.border-0.py-1'

    const changeStateOptions = {
      NORMAL: {
        text: 'Поставить на дежурство',
        bTextPostfix: 'здание',
        fTextPostfix: 'этаж',
      },
      GUARDED: {
        text: 'Поставить на охрану',
        bTextPostfix: 'здание',
        fTextPostfix: 'этаж',
      },
      BLOCKED: {
        text: 'Заблокировать',
        bTextPostfix: 'здание',
        fTextPostfix: 'этаж',
      },
      BLOCKED_SIDE_A: {
        text: 'Заблокировать сторону А',
        bTextPostfix: 'в здании',
        fTextPostfix: 'на этаже',
      },
      BLOCKED_SIDE_B: {
        text: 'Заблокировать сторону B',
        bTextPostfix: 'в здании',
        fTextPostfix: 'на этаже',
      },
      UNBLOCKED: {
        text: 'Разблокировать',
        bTextPostfix: 'здание',
        fTextPostfix: 'этаж',
      }
    }
    const optionsArr = Object.keys(changeStateOptions)

    switch (type) {
      case 'building':
        options = optionsArr.map(stateName => {
          if (pointUuids.every(uuid => mPoints.get(uuid).state === stateName)) return null
          return m(
            optStyle,
            { onclick: this.onChangePointsState.bind(this, stateName, pointUuids) },
            m('.d-flex.justify-content-start', [
              AccessPointState.getStateIcon(stateName),
              m('.ml-3', `${changeStateOptions[stateName].text} ${changeStateOptions[stateName].bTextPostfix}`)
            ])
          )
        })
        break

      case 'floor':
        options = optionsArr.map(stateName => {
          if (pointUuids.every(uuid => mPoints.get(uuid).state === stateName)) return null
          return m(
            optStyle,
            { onclick: this.onChangePointsState.bind(this, stateName, pointUuids) },
            m('.d-flex.justify-content-start', [
              AccessPointState.getStateIcon(stateName),
              m('.ml-3', `${changeStateOptions[stateName].text} ${changeStateOptions[stateName].fTextPostfix}`)
            ])
          )
        })
        break

      default:
        options = []
    }

    return m('.list-group', options)
  }

  createBuilding([buildingName, building]) {
    const id = `building-${buildingName}`
    const priorityName = building.state.names[0]
    const colorName = priorityName ? AccessPointState.getColorName(priorityName) : 'secondary'

    return m(`#logAccordion${id}.card.border-${colorName}.mb-4`, {
      oncontextmenu: this.onContextMenu.bind(this, 'building', { pointUuids: building.accessPoints }),
    }, [
      // header
      m(
        `#headingOne${id}.row.card-body.form-inline.align-items-center.mr-2[data-toggle=collapse][data-target=#collapseLogAccordion${id}][aria-expanded=${building.isOpen}][aria-controls=collapseLogAccordion${id}]`,
        {
          onclick: e => this.onBuildingClick(e, building, buildingName),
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
        [...building.mFloors].map(floorArr => this.createFloor(floorArr))
      ),
    ])
  }

  createFloor([floorName, floor]) {
    const priorityName = floor.state.names[0]
    const colorName = priorityName ? AccessPointState.getColorName(priorityName) : 'secondary'
    const tag = floor.tag || 'noBuildingNoFloor'

    return m(`.card.flex-row.align-items-center.border-${colorName}${floor.isHovered ? '.bg-light' : ''}.p-3.mb-3#${tag}`, {
      style: { cursor: 'pointer' },
      onmouseenter: () => { floor.isHovered = true },
      onmouseleave: () => { floor.isHovered = false },
      onclick: () => { m.route.set(`${this.componentPath_}/${floor.planUuid}`) },
      oncontextmenu: this.onContextMenu.bind(this, 'floor', { pointUuids: floor.accessPoints }),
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
      this.createContextMenu(),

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
