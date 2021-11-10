import m from 'mithril'
import notification from '../../../services/notification'
import listener from '../../../services/sse-listener'
import NotificationEventModel from '../../../models/notification-event'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import AccessControlPlanUtils from './utils'
import AccessPointState from './access-point-state'
import AccessControlPlanModel from '../../../models/access-control-plan/access-control-plan'
import PlanImageModel from '../../../models/access-control-plan/plan-image'
import SelectInput from '../../common/controls/select-input'
import CustomDropdown from '../../common/custom-dropdown'
import CustomDialog from '../../common/custom-dialog'
import Icon from '../../common/icon'
import ExpandArrow from '../../common/graphic-elements/expand-arrow'
import Draggable from '../../common/drag-n-drop/draggable'
import Droppable from '../../common/drag-n-drop/droppable'

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()

    this.planModel_ = {}
    this.mPlanModels_ = new Map()
    this.planUuid_ = m.route.param('uuid')
    this.imageModel_ = {}
    this.image_ = new Image()

    this.floorName_ = ''
    this.buildingName_ = ''

    this.componentName_ = 'access_control_plans'
    this.componentPath_ = `/skd/access_control_plans/${this.planUuid_}`

    this.mBuildings_ = new Map()
    this.mPoints_ = new Map()
    /**  key: AccessPoint.uuid, value: Marker */
    this.mMarkers_ = {}

    /** menu points uuids to show */
    this.sCurrentPoints_ = new Set()
    this.sCurrentPointsNoFloor_ = new Set()
    this.sPointsNoBuilding_ = new Set()
    /** menu points uuids not to show */
    this.sPointsInUse_ = new Set()
    this.pointStateOptions_ = AccessPointState.getEditableStateNames().map(value => ({
      value,
      name: AccessPointState.getRuName(value)
    }))

    this.scaleCoeff_ = 1
    this.zoomCoeff_ = 1
    this.zoomFactor_ = 1.05
    this.zoomFocus_ = { x: 0, y: 0 }
    this.translate_ = { x: 0, y: 0 }
    this.panTranslate_ = { x: 0, y: 0 }
    this.panStart_ = { x: 0, y: 0 }

    this.contextMenu_ = {
      displayType: '',
      data: {},
      isShown: false
    }
    this.dialog_ = {
      displayType: 'none'
    }
    this.drag_ = {
      isActive: false,
      data: {}
    }

    this.isEditable_ = true
    this.isLoading_ = false
    this.isPanning_ = false
    this.setZonesMode_ = false
    this.movingPointUuid_ = ''
    this.movingExtraMarkerElem_ = null

    this.canvasElem_ = null

    this.handleResize_ = () => { this.onResize() }
    this.handleSSE_ = (data) => { this.onSSE(data) }
  }

  onupdate() {
    if (this.planUuid_ !== m.route.param('uuid')) {
      this.onremove()
      this.oninit()
      this.oncreate()
    }
  }

  oninit() {
    this.isLoading_ = true
    this.planUuid_ = m.route.param('uuid')
    super.oninit()
    listener.subscribe(NotificationEventModel.TYPE, this.handleSSE_)
  }

  oncreate() {
    super.oncreate()

    window.addEventListener('resize', this.handleResize_)

    this.updateState()
      .then(imageModel => {
        if (imageModel) {
          this.imageModel_ = imageModel
        } else {
          this.setEmptyImageModel()
        }
        this.isLoading_ = false
        m.redraw()
      })
      .catch(err => {
        this.onError(err)
        this.isLoading_ = false
        m.redraw()
      })
  }

  onremove() {
    super.onremove()
    window.removeEventListener('resize', this.handleResize_)
    listener.unsubscribe(NotificationEventModel.TYPE, this.handleSSE_)
  }

  updateState() {
    const mPoints = this.mPoints_
    const planUuid = this.planUuid_
    const sPointsInUse = this.sPointsInUse_
    const mPlanModels = this.mPlanModels_

    return AccessControlPlanModel.loadAll()
      .then(planModels => {
        let planModel

        /** set sPointsInUse and current planModel and mPlanModels */
        planModels.forEach(plan => {
          if (plan.uuid === planUuid) {
            planModel = plan
          } else {
            plan.mMarkers.forEach(marker => { sPointsInUse.add(marker.pointUuid) })
          }
          mPlanModels.set(plan.uuid, plan)
        })

        this.planModel_ = planModel
        this.mMarkers_ = this.planModel_.mMarkers
        this.buildingName_ = planModel.building || AccessControlPlanUtils.getNoBuildingName()
        this.floorName_ = planModel.floor || AccessControlPlanUtils.getNoFloorName()
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        const mMarkers = this.mMarkers_
        points.forEach(point => { mPoints.set(point.uuid, point) })

        /** set full buildings structure */
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points, {
          pointsTagIterationCb: (point, mBuilds, tag) => {
            const [floorName, buildingName] = AccessControlPlanUtils.getNamesFromTag(tag)
            const building = mBuilds.get(buildingName)
            const floor = building.mFloors.get(floorName)

            AccessControlPlanUtils.addPointState(building, point)
            AccessControlPlanUtils.addPointState(floor, point)
          }
        })

        this.setPointsToShow()

        /** set point model to marker.point */
        mMarkers.forEach(marker => { marker.point = mPoints.get(marker.pointUuid) })

        /** add plan model uuid to floor for routing */
        mPlanModels.forEach(model => {
          const building = this.mBuildings_.get(model.building)
          const floor = building.mFloors.get(model.floor)
          floor.planUuid = model.uuid
        })

        return PlanImageModel.load(planUuid)
      })
  }

  setPointsToShow() {
    const sPointsInUse = this.sPointsInUse_
    const mBuildings = this.mBuildings_
    const building = mBuildings.get(this.buildingName_)
    const currentFloor = building.mFloors.get(this.floorName_)
    const sCurrentPoints = this.sCurrentPoints_
    const sCurrentPointsNoFloor = this.sCurrentPointsNoFloor_
    const sPointsNoBuilding = this.sPointsNoBuilding_
    const isEditable = this.isEditable_
    const mMarkers = this.planModel_.mMarkers

    if (currentFloor) {
      currentFloor.accessPoints.forEach(pointUuid => {
        if (!sPointsInUse.has(pointUuid)) {
          if (!isEditable && !mMarkers.has(pointUuid)) { return }
          sCurrentPoints.add(pointUuid)
        }
      })
    }

    const currentNoFloor = building.mFloors.get(AccessControlPlanUtils.getNoFloorName())
    if (currentNoFloor) {
      currentNoFloor.accessPoints.forEach(pointUuid => {
        if (!sPointsInUse.has(pointUuid) && !sCurrentPoints.has(pointUuid)) {
          if (!isEditable && !mMarkers.has(pointUuid)) { return }
          sCurrentPointsNoFloor.add(pointUuid)
        }
      })
    }

    mBuildings
      .get(AccessControlPlanUtils.getNoBuildingName())
      ?.mFloors.forEach(floor => {
        floor.accessPoints.forEach(pointUuid => {
          if (
            !sPointsInUse.has(pointUuid) && !sCurrentPoints.has(pointUuid)
            && !sCurrentPointsNoFloor.has(pointUuid)
          ) {
            if (!isEditable && !mMarkers.has(pointUuid)) { return }
            sPointsNoBuilding.add(pointUuid)
          }
        })
      })
  }

  onSSE() {
    this.isLoading_ = true
    this.updateState()
      .then(() => {
        this.isLoading_ = false
        m.redraw()
      })
  }

  closeDialog() {
    const dialog = this.dialog_

    dialog.displayType = 'none'
  }

  closeContextMenu() {
    const contextMenu = this.contextMenu_

    contextMenu.displayType = ''
    contextMenu.isShown = false
    contextMenu.data = {}
  }

  deletePlan() {
    const imageModel = this.imageModel_
    const planModel = this.planModel_

    this.isLoading_ = true
    imageModel.delete()
      .then(() => {
        this.canvasElem_ = null
        this.setEmptyImageModel()
        planModel.clear()
        return planModel.save()
      })
      .then(() => { this.isLoading_ = false })
      .catch(err => {
        this.isLoading_ = false
        this.onError(err)
      })

    this.closeContextMenu()
  }

  endDrag() {
    const drag = this.drag_
    drag.isActive = false
    drag.data = {}
  }

  startDrag(data) {
    const drag = this.drag_
    drag.isActive = true
    drag.data = data
  }

  onContextMenu(...args) {
    const [type, data] = args
    const e = args[args.length - 1]

    e.preventDefault()
    const contextMenu = this.contextMenu_
    contextMenu.displayType = type
    contextMenu.isShown = true
    contextMenu.data = data || {}
    contextMenu.data.event = e
    m.redraw()
  }

  onError(err, dsc = `Ошибка ${err?.status || ''} при загрузке данных`) {
    if (err?.status === 401) { m.route.set('/login', { redirect: this.componentPath_ ? this.componentPath_ : '/' }); return }
    notification.addError({
      header: dsc,
      body: `${err?.message || ''}`,
      isAutoRemove: false
    })
  }

  getCursorCoord(naturalPoint, translate, zoomCoeff = this.zoomCoeff_) {
    return zoomCoeff * naturalPoint + translate
  }

  getNaturalCoord(cursorPoint, translate, zoomCoeff = this.zoomCoeff_) {
    return (cursorPoint - translate) / zoomCoeff
  }

  getZoomTranslate(newNaturalFocus, newCursorFocus, newZoomCoeff = this.zoomCoeff_) {
    return newCursorFocus - newNaturalFocus * newZoomCoeff
  }

  onZoomCanvas(e) {
    const oldZoomCoeff = this.zoomCoeff_
    const scaleCoeff = this.scaleCoeff_
    const zoomCoords = this.zoomFocus_
    const zoomFactor = this.zoomFactor_
    const translate = this.translate_
    const canvas = this.canvasElem_
    const rect = canvas.getBoundingClientRect()

    e.preventDefault()

    if (e.deltaY > 0 && this.zoomCoeff_ > 0.5) { this.zoomCoeff_ /= zoomFactor }
    if (e.deltaY < 0 && (this.zoomCoeff_ * scaleCoeff) < 10) { this.zoomCoeff_ *= zoomFactor }
    const newZoomCoeff = this.zoomCoeff_

    const cursorX = (e.x - rect.left) / scaleCoeff
    const cursorY = (e.y - rect.top) / scaleCoeff

    const newXFocus = this.getNaturalCoord(cursorX, translate.x, oldZoomCoeff)
    const newYFocus = this.getNaturalCoord(cursorY, translate.y, oldZoomCoeff)

    translate.x = this.getZoomTranslate(newXFocus, cursorX, newZoomCoeff)
    translate.y = this.getZoomTranslate(newYFocus, cursorY, newZoomCoeff)

    zoomCoords.x = newXFocus
    zoomCoords.y = newYFocus

    this.updatePlan()
  }

  onPanStart(e) {
    const panStart = this.panStart_
    const scaleCoeff = this.scaleCoeff_
    const canvas = this.canvasElem_
    const rect = canvas.getBoundingClientRect()

    if (e.button === 0) {
      e.preventDefault()
      this.isPanning_ = true
      panStart.x = (e.x - rect.left) / scaleCoeff
      panStart.y = (e.y - rect.top) / scaleCoeff
    }
  }

  onPanEnd() {
    const panTranslate = this.panTranslate_
    const panStart = this.panStart_

    this.isPanning_ = false
    panStart.x = 0
    panStart.y = 0
    panTranslate.x = 0
    panTranslate.y = 0
  }

  onPan(e) {
    if (!this.isPanning_) return
    const panStart = this.panStart_
    const translate = this.translate_
    const panTranslate = this.panTranslate_
    const scaleCoeff = this.scaleCoeff_
    const canvas = this.canvasElem_
    const rect = canvas.getBoundingClientRect()

    e.preventDefault()

    const newPanTranslateX = (e.x - rect.left) / scaleCoeff - panStart.x
    const newPanTranslateY = (e.y - rect.top) / scaleCoeff - panStart.y

    translate.x += newPanTranslateX - panTranslate.x
    translate.y += newPanTranslateY - panTranslate.y

    panTranslate.x = newPanTranslateX
    panTranslate.y = newPanTranslateY

    this.updatePlan()
  }

  onResize() {
    if (this.imageModel_.image_data) {
      this.setScaleCoeff()
      this.updatePlan()
    }
  }

  onLoadImgFromFile(files) {
    if (files.length) {
      const reader = new FileReader()
      const imageModel = this.imageModel_

      reader.onload = () => {
        imageModel.image_data = reader.result
        this.isLoading_ = false
        this.setImage()

        imageModel.create()
          .catch(err => {
            this.isLoading_ = false
            this.onError(err)
          })
      }

      reader.onerror = (err) => {
        this.onError(err, 'Ошибка  считывании изображения')
      }

      this.isLoading_ = true
      reader.readAsDataURL(files[0])
    }
  }

  setImage() {
    const planModel = this.planModel_
    const image = this.image_

    image.onload = () => {
      if (
        planModel.naturalWidth !== image.naturalWidth
        || planModel.naturalHeight !== image.naturalHeight
      ) {
        planModel.naturalWidth = image.naturalWidth
        planModel.naturalHeight = image.naturalHeight
        planModel.save()
      }
      this.updatePlan()
    }

    image.onerror = (err) => {
      this.onError(err, 'Ошибка отрисовки изображения')
    }

    image.src = this.imageModel_.image_data
  }

  setEmptyImageModel() {
    this.imageModel_ = new PlanImageModel({ uuid: this.planUuid_, image_data: '' })
  }

  markerAddNew(point, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.addMarker({ pointUuid: point.uuid })

    marker.point = point
    if (this.setMarkerCoords(marker, clickEvent)) {
      planModel.save()
        .catch(err => { this.onError(err) })
    } else {
      planModel.deleteMarker(point.uuid)
    }

    m.redraw()
  }

  markerMove(pointUuid, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.getMarker(pointUuid)
    const drag = this.drag_

    if (this.setMarkerCoords(marker, clickEvent, drag.data.pointerOffset)) {
      planModel.save()
        .catch(err => { this.onError(err) })
    }

    this.movingPointUuid_ = ''
    m.redraw()
  }

  onMarkerDelete(pointUuid) {
    const planModel = this.planModel_

    planModel.deleteMarker(pointUuid)
    this.updatePlan()
    planModel.save()
      .catch(err => { this.onError(err) })
    this.closeContextMenu()
  }

  onChangePointState(point, newState) {
    point.state = newState
    point.save()
      .catch(err => { this.onError(err) })
    const canvas = this.canvasElem_
    this.drawCanvasPlan(canvas)
    this.closeContextMenu()
  }

  async onChangeAllPointState(newState) {
    const mMarkers = this.mMarkers_

    this.closeContextMenu()

    for (const [, marker] of mMarkers) {
      marker.point.state = newState
      await marker.point.save()
        .catch(err => { this.onError(err) })
    }
    this.updatePlan()
  }

  setScaleCoeff() {
    const planModel = this.planModel_
    const menuColumn = document.getElementById('menu-column')
    const canvasWrapper = document.getElementById('access-control-plan-wrapper')
    const canvas = this.canvasElem_
    const canvasWrapperRect = canvasWrapper.getBoundingClientRect()
    const menuColumnRect = menuColumn.getBoundingClientRect()

    const viewZoneWidth = menuColumnRect.left - canvasWrapperRect.left

    const vh = Math.min(
      window.innerHeight,
      document.documentElement.clientHeight
    )

    const viewZoneHeight = vh - canvasWrapperRect.top - 35

    if (viewZoneWidth - planModel.naturalWidth > viewZoneHeight - planModel.naturalHeight) {
      this.scaleCoeff_ = viewZoneHeight / planModel.naturalHeight
    } else {
      this.scaleCoeff_ = viewZoneWidth / planModel.naturalWidth
    }

    canvas.width = viewZoneWidth
    canvas.height = viewZoneHeight
  }

  setMarkerCoords(marker, e, pointerOffset = { x: 0, y: 0 }) {
    const planModel = this.planModel_
    const canvas = this.canvasElem_
    const rect = canvas.getBoundingClientRect()
    const scaleCoeff = this.scaleCoeff_
    const translate = this.translate_

    const pointerX = ((e.x - rect.left)) / scaleCoeff + pointerOffset.x
    const pointerY = ((e.y - rect.top)) / scaleCoeff + pointerOffset.y

    const naturalX = this.getNaturalCoord(pointerX, translate.x)
    const naturalY = this.getNaturalCoord(pointerY, translate.y)

    if (
      naturalX > 0 && naturalX < planModel.naturalWidth
      && naturalY > 0 && naturalY < planModel.naturalHeight
    ) {
      marker.x = naturalX
      marker.y = naturalY
      this.updatePlan()
      return true
    }

    return false
  }

  updatePlan() {
    const canvas = this.canvasElem_

    if (canvas) {
      this.drawCanvasPlan(canvas)
      m.redraw()
    }
  }

  drawCanvasPlan(canvas) {
    const img = this.image_
    const planModel = this.planModel_
    const ctx = canvas.getContext('2d')
    const zoomCoeff = this.zoomCoeff_
    const scaleCoeff = this.scaleCoeff_
    const translate = this.translate_

    ctx.clearRect(0, 0, planModel.naturalWidth, planModel.naturalHeight)

    ctx.setTransform(
      zoomCoeff * scaleCoeff,
      0,
      0,
      zoomCoeff * scaleCoeff,
      (translate.x) * scaleCoeff,
      (translate.y) * scaleCoeff
    )

    ctx.drawImage(img, 0, 0)
  }

  createPlan() {
    const isPanning = this.isPanning_
    return m('#access-control-plan-wrapper', [
      m('canvas#access-control-plan-canvas', {
        oncreate: () => {
          this.canvasElem_ = document.getElementById('access-control-plan-canvas')
          this.setScaleCoeff()
          this.setImage()
        },
        onwheel: this.onZoomCanvas.bind(this),
        oncontextmenu: this.onContextMenu.bind(this, 'plan'),
        onpointerdown: this.onPanStart.bind(this),
        onpointerup: this.onPanEnd.bind(this),
        onpointermove: this.onPan.bind(this),
        style: { cursor: isPanning ? 'grabbing' : '' }
      })
    ])
  }

  createMarkers() {
    const mMarkers = this.mMarkers_

    return Array.from(mMarkers).map(([, marker]) => {
      const point = marker.point
      if (!point) { return null }

      return m('', [
        this.createMarkerCard(marker),
        this.createMarker(marker),
      ])
    })
  }

  createMarkerCard(marker) {
    const point = marker.point
    const translate = this.translate_
    const scaleCoeff = this.scaleCoeff_
    const isSelected = !this.movingPointUuid_ || (point.uuid === this.movingPointUuid_)
    const left = this.getCursorCoord(marker.x, translate.x) * scaleCoeff
    const top = this.getCursorCoord(marker.y, translate.y) * scaleCoeff

    return m(
      `.card.border-${AccessPointState.getColorName(point.state)}.position-absolute.px-2.py-1${isSelected ? '' : '.opacity-50'}`,
      {
        oncontextmenu: this.onContextMenu.bind(this, 'marker', { point }),
        onwheel: this.onZoomCanvas.bind(this),
        style: {
          left: `${left}px`,
          top: `${top - 42}px`
        }
      },
      [
        m('.d-flex.align-items-center.text-truncate', [
          AccessPointState.getIcon(point.type, point.state),
          m('.ml-2', point.name)
        ])
      ]
    )
  }

  createMarker(marker, offsetCoords = { x: 0, y: 0 }) {
    const translate = this.translate_
    const scaleCoeff = this.scaleCoeff_
    const r = marker.diameter / 2
    const markerScale = marker.diameter / 24
    const left = this.getCursorCoord(marker.x, translate.x) * scaleCoeff + offsetCoords.x
    const top = this.getCursorCoord(marker.y, translate.y) * scaleCoeff + offsetCoords.y

    return m(Icon, {
      name: 'donut-marker',
      color: AccessPointState.getStateColor(marker.point?.state) || '#000',
      styleClass: '.position-absolute',
      cssStyle: {
        left: `${left - r / markerScale}px`,
        top: `${top - r / markerScale}px`,
        transform: `scale(${markerScale})`,
      }
    })
  }

  createDialog() {
    const dialog = this.dialog_

    switch (dialog.displayType) {
      case 'planDeleteWarning':
        return m(CustomDialog, {
          header: 'При удалении графплана удалятся все маркеры. Продолжить?',
          confirmBtnText: 'Удалить',
          confirmBtnStyleClass: '.btn-outline-danger',
          cancelCb: this.closeDialog.bind(this),
          confirmCb: () => {
            this.deletePlan()
            this.closeDialog()
          }
        })

      default:
        return null
    }
  }

  createListAccordion(name, list, id) {
    let isOpen = true

    return m(`#listAccordion${id}.mb-4`, [
      // header
      m(
        `[data-toggle=collapse][data-target=#collapseLogAccordion${id}][aria-expanded=${isOpen}][aria-controls=collapseLogAccordion${id}]`,
        {
          onclick: e => { ExpandArrow.handleExpand(e); isOpen = !isOpen },
          style: { cursor: 'pointer' },
        },
        [
          m('.d-flex.align-items-center', [
            m('.mb-2', m(ExpandArrow, { isExpanded: isOpen })),
            m('.h5', name)
          ]),
          m('.dropdown-divider.mt-0.mb-3'),
        ]
      ),

      // body
      m(
        `#collapseLogAccordion${id}.collapse.pt-0${isOpen ? '.show' : ''}[aria-labelledby=headingOne][data-parent=#listAccordion${id}]`,
        list
      ),
    ])
  }

  createMenu() {
    const sCurrentPoints = this.sCurrentPoints_
    const sCurrentPointsNoFloor = this.sCurrentPointsNoFloor_
    const sPointsNoBuilding = this.sPointsNoBuilding_
    const bName = this.buildingName_
    const fName = this.floorName_
    const noBName = AccessControlPlanUtils.getNoBuildingName()
    const noFName = AccessControlPlanUtils.getNoFloorName()

    return m('.card#access-points-menu', { style: { right: 0, minWidth: '350px', height: '72vh' } }, [
      m('h5.card-header', this.buildingName_),
      m('.card-body.overflow-auto-y', [
        !!sCurrentPoints.size
          && this.createListAccordion(`${bName}, ${fName}`, this.createPointsList(sCurrentPoints), 'current-points'),
        !!sCurrentPointsNoFloor.size
          && this.createListAccordion(`${bName}, ${noFName}`, this.createPointsList(sCurrentPointsNoFloor), 'current-points-no-floor'),
        !!sPointsNoBuilding.size
          && this.createListAccordion(noBName, this.createPointsList(sPointsNoBuilding), 'no-building-points'),
      ])
    ])
  }

  createAccessPointStateBar(areaState) {
    return m('.row.justify-content-end.flex-wrap.g-1', [
      areaState.names.map((stateName, i) => m('.col-auto', [
        m(`.badge.py-2${i === 0 ? AccessPointState.getStyleClass(stateName) : '.badge-secondary'}`,
          { title: `${AccessPointState.getRuName(stateName)}` },
          [
            m('.d-flex.align-items-center', [
              AccessPointState.getStateIcon(stateName, { color: '#FFF', size: 'Small' }),
              m('.ml-2', `${areaState[stateName].size}`)
            ])
          ]),
      ]))
    ])
  }

  createBuildingContextMenu() {
    const mBuildings = this.mBuildings_
    const buildingName = this.buildingName_

    return m('.w-100#building-menu.dropdown-menu', [
      [...mBuildings].map(([bName, b], i) => {
        if (bName === buildingName) return null
        return m('', [
          m('.d-flex.justify-content-between.align-items-center.dropdown-item.py-1', {
            onclick: () => {
              const path = `${this.componentPath_.slice(0, this.componentPath_.lastIndexOf('/'))}/:uuid`
              m.route.set(path, { uuid: [...b.mFloors][0][1].planUuid })
              document.getElementById('building-menu').classList.toggle('show')
            }
          }, [
            m('.col-4', m('strong', bName)),
            m('.col', this.createAccessPointStateBar(b.state))
          ]),
          (i !== mBuildings.size - 1) && m('.dropdown-divider')
        ])
      })
    ])
  }

  createMenu2() {
    const mBuildings = this.mBuildings_
    const buildingName = this.buildingName_
    const building = mBuildings.get(buildingName)
    const mFloors = building?.mFloors || []

    return m('.card', [
      m('.card-header.position-relative', [
        m('.d-flex.justify-content-between.align-items-center', [
          m('h5.mb-0', 'Главный корпус'),
          m('button.btn.btn-outline-dark', {
            onclick: () => {
              document.getElementById('building-menu').classList.toggle('show')
            }
          }, [
            m('i.far.fa-building.font-size-24')
          ])
        ]),
        this.createBuildingContextMenu()
      ]),
      m('.card-body', [
        [...mFloors].map(([floorName, floor]) => this.createListAccordion2(floorName, this.createPointsList2(floor.accessPoints))),
      ])
    ])
  }

  createListAccordion2(name, list) {
    const isOpened = name === this.floorName_
    const floor = this.mBuildings_.get(this.buildingName_).mFloors.get(name)

    return m('ul.list-group.list-group-flush', [
      m(`.li.list-group-item${!isOpened ? '.list-group-item-action' : ''}.px-1`, [
        m('.row.justify-content-end', [
          m('.col-12', {
            style: { cursor: isOpened ? '' : 'pointer' },
            onclick: () => {
              if (!isOpened) {
                const path = `${this.componentPath_.slice(0, this.componentPath_.lastIndexOf('/'))}/:uuid`
                m.route.set(path, { uuid: floor.planUuid })
              }
            }
          }, [
            m('.row.justify-content-between.align-items-center', [
              m('.col-4', m('strong', name)),
              m('.col', this.createAccessPointStateBar(floor.state))
            ]),
          ]),
          m('.col-11', m(`.collapse.my-2${isOpened ? '.show' : ''}`, list)),
        ])
      ]),
    ])
  }

  createPointsList2(sPointUuids) {
    const isEditable = this.isEditable_
    const mMarkers = this.mMarkers_
    const mPoints = this.mPoints_

    return [...sPointUuids].map(pointUuid => {
      const point = mPoints.get(pointUuid)
      const isDragDisabled = !this.imageModel_.image_data || mMarkers.has(point.uuid)

      return m('.form-row.align-items-center.mb-2', [
        m('.col-12', m('strong', point.name)),
        isEditable && !isDragDisabled && m('.col-auto', this.createDraggablePoint(point)),
        isEditable && isDragDisabled && m('.col-auto', m('i.fas.fa-map-marker-alt.text-secondary.font-size-24')),
        m('.col', [
          m(SelectInput, {
            options: this.pointStateOptions_,
            model: point,
            model_prop: 'state',
            css_style: { borderRadius: '0.25rem' },
            disabled: !mMarkers.has(point.uuid),
            onchange: (stateOptions, newState) => {
              this.onChangePointState(point, newState)
            }
          })
        ])
      ])
    })
  }

  createPointsList(sPointUuids) {
    const isEditable = this.isEditable_
    const mMarkers = this.mMarkers_
    const mPoints = this.mPoints_

    return m('', [
      [...sPointUuids].map(pointUuid => {
        const point = mPoints.get(pointUuid)
        const isDragDisabled = !this.imageModel_.image_data || mMarkers.has(point.uuid)

        return m('.card.p-3.mb-3.flex-column', { key: `access-point-menu-item-${point.uuid}` }, [
          m('.h6', point.name),
          m('.d-flex.mx-2', [
            isEditable && !isDragDisabled && m('.d-flex.align-items-center.mr-3', this.createDraggablePoint(point)),
            isEditable && isDragDisabled && m('.d-flex.align-items-center.mr-3', m('i.fas.fa-map-marker-alt.text-secondary.font-size-24')),

            m(SelectInput, {
              options: this.pointStateOptions_,
              model: point,
              model_prop: 'state',
              css_style: { borderRadius: '0.25rem' },
              disabled: !mMarkers.has(point.uuid),
              onchange: (stateOptions, newState) => {
                this.onChangePointState(point, newState)
              }
            })
          ])
        ])
      })
    ])
  }

  createDraggablePoint(point) {
    return m(Draggable, {
      styleClass: '',
      cssStyle: 'cursor: move;',
      onmousedown: this.startDrag.bind(this, { point }),
      onmouseup: () => { this.endDrag() },
      ondragend: () => { this.endDrag() },
      body: [
        m('i.fas.fa-map-marker-alt.font-size-24')
      ]
    })
  }

  createDraggableMarkers() {
    const mMarkers = this.mMarkers_
    const scaleCoeff = this.scaleCoeff_
    const translate = this.translate_
    const drag = this.drag_
    const canvas = this.canvasElem_
    const rect = canvas?.getBoundingClientRect()

    return Array.from(mMarkers).map(([, marker]) => {
      const point = marker.point
      if (!point) { return null }
      const left = this.getCursorCoord(marker.x, translate.x) * scaleCoeff
      const top = this.getCursorCoord(marker.y, translate.y) * scaleCoeff

      return m('', [
        m(Draggable, {
          cssStyle: { cursor: 'move' },
          onmousedown: (e) => {
            if (e.button !== 0) return
            this.movingPointUuid_ = point.uuid

            const deltaX = (left - (e.x - rect.left)) / scaleCoeff
            const deltaY = (top - (e.y - rect.top)) / scaleCoeff

            this.startDrag({
              point,
              pointerOffset: { x: deltaX, y: deltaY }
            })
          },
          ondrag: (e) => {
            const deltaX = drag.data.pointerOffset.x
            const deltaY = drag.data.pointerOffset.y
            const offsetX = (e.x - rect.left) - left + deltaX * scaleCoeff
            const offsetY = (e.y - rect.top) - top + deltaY * scaleCoeff
            this.movingExtraMarkerElem_ = this.createMarker(marker, { x: offsetX, y: offsetY })
          },
          onmouseup: () => { this.endDrag(); this.movingPointUuid_ = ''; this.movingExtraMarkerElem_ = null },
          ondragend: () => { this.endDrag(); this.movingPointUuid_ = ''; this.movingExtraMarkerElem_ = null },
          body: this.createMarkerCard(marker)
        }),
        this.createMarker(marker)
      ])
    })
  }

  createDroppablePlanWrapper() {
    const drag = this.drag_
    const canvas = this.canvasElem_
    if (!canvas) return null

    return m(Droppable, {
      ondrop: this.movingPointUuid_ ? this.markerMove.bind(this, this.movingPointUuid_) : this.markerAddNew.bind(this, drag.data.point),
      styleClass: '.position-absolute.border-0',
      cssStyle: `width: ${canvas.width}px; height: ${canvas.height}px; pointer-events: ${drag.isActive ? 'auto' : 'none'};`
    })
  }

  createHeader() {
    return m('', [
      m('.d-flex.justify-content-between.align-items-center.mx-4', [
        m('.d-flex.justify-content-between.align-items-center', [
          m('.h2.font-weight-bold', this.buildingName_),
          m('.h2.font-weight-bold', `, ${this.floorName_}`)
        ]),
        m('.text-secondary.font-weight-bold', {
          href: this.componentPath_.slice(0, this.componentPath_.lastIndexOf('/')),
          oncreate: m.route.link,
          style: { cursor: 'pointer' }
        }, 'Назад')
      ]),

      m('.dropdown-divider.mb-4'),
    ])
  }

  createUploader() {
    return m('', [
      m('label.btn.btn-outline-success', [
        'Выберите изображение',
        m('input', {
          style: { display: 'none' },
          type: 'file',
          onchange: event => { if (event.target.files.length) { this.onLoadImgFromFile(event.target.files) } }
        })
      ]),
    ])
  }

  createContextMenu() {
    const contextMenu = this.contextMenu_
    const rect = this.canvasElem_?.getBoundingClientRect()
    const e = contextMenu.data.event

    return (
      contextMenu.isShown && m(CustomDropdown, {
        id: 'access-control-plan-dropdown',
        cssStyle: 'top: unset; min-width: 400px;',
        body: this.createContextMenuBody(contextMenu.displayType),
        on_close_cb: this.closeContextMenu.bind(this),
        left: `${e.clientX - rect.left}px`,
        top: `${e.clientY - rect.top}px`,
      })
    )
  }

  createContextMenuBody(type) {
    let options = []
    const contextMenu = this.contextMenu_
    const optStyle = 'li.list-group-item.list-group-item-action.list-group-item-light.border-0.py-1'
    const point = contextMenu.data.point
    const mMarkers = this.mMarkers_
    const isEditable = this.isEditable_

    const changeStateOptions = {
      NORMAL: 'Поставить на дежурство', GUARDED: 'Поставить на охрану', BLOCKED: 'Заблокировать', BLOCKED_SIDE_A: 'Заблокировать сторону А', BLOCKED_SIDE_B: 'Заблокировать сторону B', UNBLOCKED: 'Разблокировать'
    }
    const optionsArr = Object.keys(changeStateOptions)

    switch (type) {
      case 'plan':
        options = isEditable
          ? [m(optStyle, { onclick: () => { this.dialog_.displayType = 'planDeleteWarning' } }, 'Удалить план')]
          : optionsArr.map(stateName => {
            if ([...mMarkers].every(([, marker]) => marker.point.state === stateName)) return null
            return m(
              optStyle,
              { onclick: this.onChangeAllPointState.bind(this, stateName) },
              m('.d-flex.justify-content-start', [
                AccessPointState.getStateIcon(stateName),
                m('.ml-3', `${changeStateOptions[stateName]} везде`)
              ])
            )
          })
        break

      case 'marker':
        options = isEditable
          ? [
            m(optStyle, { onclick: this.onMarkerDelete.bind(this, point.uuid) }, 'Удалить маркер'),
          ]
          : Object.keys(changeStateOptions).map(stateName => {
            if (point.state === stateName) return null
            return m(
              optStyle,
              { onclick: this.onChangePointState.bind(this, point, stateName) },
              m('.d-flex.justify-content-start', [
                AccessPointState.getIcon(point.type, stateName),
                m('.ml-3', changeStateOptions[stateName])
              ])
            )
          })
        break

      default:
        options = []
    }

    return m('.list-group', options)
  }

  componentView() {
    const imgModel = this.imageModel_
    const isEditable = this.isEditable_
    const isLoading = this.isLoading_

    return m('.row.h-100', [
      this.createDialog(),

      m('.col.pr-0#plan-column', [
        isLoading
          && m('.h-100.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', m('.spinner-grow.text-secondary')),
        !isLoading && !imgModel.image_data
          && m('.h-100.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', [
            isEditable && this.createUploader(),
            !isEditable && m('.h4.font-weight-bold', 'Изображение не загружено :('),
          ]),
        !isLoading && imgModel.image_data
          && m('.h-100.position-relative.overflow-hidden', [
            this.createContextMenu(),
            isEditable && this.createDroppablePlanWrapper(),
            this.createPlan(),
            isEditable ? this.createDraggableMarkers() : this.createMarkers(),
            this.movingExtraMarkerElem_
          ]),
      ]),

      m('.col-4.pl-0#menu-column', this.createMenu2())
    ])
  }
}

export default AccessControlPlan
