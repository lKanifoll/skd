import m from 'mithril'
import notification from '../../../services/notification'
import BasicComponent from '../../common/basic-component'
import AccessPoints from '../../../models/access-point-v2/access-point'
import AccessPointState from './access-point-state'
import AccessControlPlanUtils from './utils'
import AccessControlPlanModel from '../../../models/access-control-plan/access-control-plan'
import CustomDropdown from '../../common/custom-dropdown'
import AuthService from '../../../services/auth'
import Util from '../../../utils/util'

class AddressMap extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'address_map'
    this.componentPath_ = '/skd/access_control_plans'

    this.mBuildings_ = new Map()
    this.mPlans_ = new Map()
    this.sPlanPoints_ = new Set()
    this.mPoints_ = new Map()

    this.contextMenu_ = {
      displayType: '',
      data: {},
      isShown: false
    }
    this.storageKey_ = 'access-control-plan-address-map'

    this.isLoading_ = false

    this.$compressButtonState = true
  }

  oninit() {
    this.isLoading_ = true
    super.oninit()
    let planModels
    const sPoints = this.sPlanPoints_
    const mPoints = this.mPoints_
    const mPlans = this.mPlans_

    AccessControlPlanModel.loadAll()
      .then(plans => {
        planModels = plans
        return AccessPoints.loadAll()
      })
      .then(points => this.updatePlans(points, planModels))
      .then(() => {
        const mBuildings = this.mBuildings_

        /** Set collection with selected points. Using for filter */
        mPlans.forEach(planModel => {
          planModel.mMarkers.forEach(marker => {
            sPoints.add(marker.pointUuid)
          })
        })

        /** add plan uuids for routing and add markers state */
        mPlans.forEach(model => {
          const building = mBuildings.get(model.building)
          const floor = building.mFloors.get(model.floor)
          floor.planUuid = model.uuid

          if (!building.planUuids) { building.planUuids = [model.uuid] } else { building.planUuids.push(model.uuid) }

          AccessControlPlanUtils.addMarkersState(mBuildings, model, mPoints)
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

          /** Are points still in this plan checking */
          let shouldPlanUpdate = false
          planModel.mMarkers.forEach(marker => {
            const point = mPoints.get(marker.pointUuid)
            let shouldDelete
            if (!point) {
              shouldDelete = true
            } else {
              const tags = point.tags
              shouldDelete = !AccessControlPlanUtils.isPointBelongsToPlan(tags, planModel)
            }
            if (shouldDelete) {
              planModel.deleteMarker(marker.pointUuid)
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

  onContextMenu(...args) {
    let type = args.length > 1 ? args[0] : null
    let data = args.length > 2 ? args[1] : null
    const e = args[args.length - 1]
    const contextMenu = this.contextMenu_

    e.preventDefault()
    e.stopPropagation()

    if (!type) {
      const elem = document.elementFromPoint(e.clientX, e.clientY)
      const buildingCardElem = elem.closest('.address-map-building-card')
      const buildingElem = elem.closest('.address-map-building')
      const floorElem = elem.closest('.address-map-floor')
      const mBuildings = this.mBuildings_

      if (buildingCardElem) {
        const building = mBuildings.get(buildingCardElem.dataset.name)
        if (floorElem) {
          type = 'floor'
          const floor = building.mFloors.get(floorElem.dataset.name)
          data = { pointUuids: [...floor.accessPoints] }
        } else if (buildingElem) {
          type = 'building'
          data = { pointUuids: [...building.accessPoints] }
        } else {
          return
        }
      } else {
        return
      }
    }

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
      contextMenu.isShown && !!contextMenu.data.pointUuids.length && m(CustomDropdown, {
        id: 'address-map-dropdown',
        cssStyle: 'top: unset; min-width: 400px;',
        body: this.createContextMenuBody(contextMenu.displayType),
        on_close_cb: this.closeContextMenu.bind(this),
        on_wrapper_context_menu: this.onContextMenu.bind(this),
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

    return m('.col-lg-4', m(`.card.shadow.h-100#logCard${id}.border-${colorName}.address-map-building-card`, {
      'data-name': buildingName,
    }, [
      m('h5.card-header.address-map-building', {
        oncontextmenu: this.onContextMenu.bind(this, 'building', { pointUuids: [...building.accessPoints] }),
      }, buildingName),
      m('.card-body', [
        m('ul.list-group.list-group-flush', [...building.mFloors].sort(([floorNameA], [floorNameB]) => floorNameB.split(' ')[1] - floorNameA.split(' ')[1]).map(floorArr => this.createFloor(floorArr)))
      ])
    ]))
  }

  createFloor([floorName, floor]) {
    const priorityName = floor.state.names[0]
    const colorName = priorityName ? AccessPointState.getColorName(priorityName) : 'secondary'
    const tag = floor.tag || 'noBuildingNoFloor'

    return m(`li.list-group-item.list-group-item-action.px-0.border-${colorName}.address-map-floor#${tag}`, {
      style: { cursor: 'pointer' },
      onclick: () => { m.route.set(`${this.componentPath_}/${floor.planUuid}`) },
      oncontextmenu: this.onContextMenu.bind(this, 'floor', { pointUuids: [...floor.accessPoints] }),
      'data-name': floorName
    }, [
      m('.row.flex-nowrap', [
        m('.col-4', m('strong', floorName)),
        m('.col', this.createAccessPointStateBar(floor.state))
      ])
    ])
  }

  createAccessPointStateBar(areaState) {
    return m('.row.justify-content-end.flex-wrap.g-1', [
      areaState.names.map((stateName) => m('.col-auto', [
        m(`.badge.py-2${AccessPointState.getStyleClass(stateName) || '.badge-secondary'}`,
          { title: `${AccessPointState.getRuName(stateName)}`, style: 'color:#FFF;' },
          [
            m('.d-flex.align-items-center', [
              AccessPointState.getStateIcon(stateName, { color: '#FFF', size: 'Small' }),
              m('.ml-1', `${areaState[stateName].size}`)
            ])
          ]),
      ]))
    ])
  }

  /**
   * Compress Server Images
   */

  componentCompressButton() {
    let state = ''
    if (!this.$compressButtonState) state = '.access-control-plans__compress-button__loading'
    return m('.access-control-plans__compress', m(`p.access-control-plans__compress-button${state}`, {
      onclick: () => {
        if (!this.$compressButtonState) return
        this.$compressButtonState = false
        this.compressAccessPlansImages()
      }
    }, state ? 'Идет обработка изображений' : 'Оптимизировать изображения графпланов'))
  }

  async compressAccessPlansImages() {
    const plans = await this.getAccessPlans()

    if (!plans.length) {
      this.$compressButtonState = true
      return
    }

    for (let i = 0; i < plans.length; ++i) {
      const plan_image = await this.getAccessPlanImage(plans[i].uuid)
      if (!plan_image) continue

      const image_size = plan_image?.image_data?.length
      if (image_size < 2100000 || image_size === undefined) continue

      const compressed_image = await this.compressImage(plan_image.image_data, image_size)
      await this.updateAccessPlanImage(plan_image.uuid, { uuid: plan_image.uuid, image_data: compressed_image })
    }

    this.$compressButtonState = true
  }

  getAccessPlans() {
    return m.request({
      method: 'GET',
      url: '/api/v1/access_control_plans',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) }
      })
  }

  getAccessPlanImage(uuid) {
    return m.request({
      method: 'GET',
      url: `/api/v1/plan_images/${uuid}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) }
      })
  }

  updateAccessPlanImage(uuid, data) {
    return m.request({
      method: 'PUT',
      data,
      url: `/api/v1/plan_images/${uuid}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) }
      })
  }

  getImageAspectSize(size, max) {
    if (size > max && size < 10000000) return (max / size).toFixed(4) - 0.27
    if (size > max) return +(max / size).toFixed(4)
    return 0.9
  }

  compressImage(img, image_size) {
    const MAX_IMG_SIZE = 2100000

    return new Promise((resolve, reject) => {
      const originalImage = new Image()
      originalImage.src = img

      originalImage.onload = () => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')

        const image_quality = this.getImageAspectSize(image_size, MAX_IMG_SIZE)
        const aspect = originalImage.width / originalImage.height

        canvas.width = originalImage.width
        canvas.height = originalImage.width / aspect

        ctx.drawImage(originalImage, 0, 0)
        const result = canvas.toDataURL('image/jpeg', image_quality)
        resolve(result)
      }

      originalImage.onerror = () => reject()
    })
  }

  /**
   * End Compress Server Images
   */

  componentView() {
    return m('.col', [

      this.isLoading_
        ? m('.d-flex.align-items-center.justify-content-center.w-100', { style: 'height: 50vh' }, m('.spinner-grow.text-secondary'))
        : m('.col-11', [
          [...this.mBuildings_].length
            ? m('.row.gy-3', [...this.mBuildings_].map((arr) => this.createBuilding(arr)))
            : m('.h3.font-weight-bold.position-absolute', { style: { top: '35vh', left: '40%' } }, 'Отсутствуют точки прохода с заполненными полями "здание" и "этаж"')
        ]),

      this.createContextMenu(),
      // this.componentCompressButton() Кнопка для сжатия изображений всех граф планов
    ])
  }
}

export default AddressMap
