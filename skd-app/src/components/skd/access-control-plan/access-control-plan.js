import m from 'mithril'
import notification from '../../../services/notification'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import AccessControlPlanUtils from './utils'
import AccessPointState from './access-point-state'
import AccessControlPlanModel from '../../../models/access-control-plan/access-control-plan'
import PlanImageModel from '../../../models/access-control-plan/plan-image'
import SelectInput from '../../common/controls/select-input'
import Prompt from '../../common/prompt'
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
    this.setMarkerMode_ = false
    this.setZonesMode_ = false
    this.movingPointUuid_ = ''

    this.canvasElem_ = null

    this.handleResize_ = () => { this.onResize() }
    this.handleMarkerAddNew_ = () => {}
    this.handleMarkerMove_ = () => {}
  }

  oninit() {
    this.isLoading_ = true
    super.oninit()
  }

  oncreate() {
    super.oncreate()
    const mPoints = this.mPoints_
    const planUuid = this.planUuid_
    const sPointsInUse = this.sPointsInUse_

    window.addEventListener('resize', this.handleResize_)

    AccessControlPlanModel.loadAll()
      .then(planModels => {
        let planModel

        /** set sPointsInUse and current planModel */
        planModels.forEach(plan => {
          if (plan.uuid === planUuid) {
            planModel = plan
          } else {
            plan.mMarkers.forEach(marker => { sPointsInUse.add(marker.pointUuid) })
          }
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

        return PlanImageModel.load(planUuid)
      })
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
    // const canvas = document.getElementById('access-control-plan-canvas')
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
    // const canvas = document.getElementById('access-control-plan-canvas')
    const rect = canvas.getBoundingClientRect()

    if (e.button === 0) {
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
    // const canvas = document.getElementById('access-control-plan-canvas')
    const rect = canvas.getBoundingClientRect()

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

  onMarkerAddNew(point) {
    this.setMarkerMode_ = true
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    this.handleMarkerAddNew_ = this.markerAddNew.bind(this, point)
    canvas.addEventListener('click', this.handleMarkerAddNew_, { once: true })
  }

  markerAddNew(point, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.addMarker({ pointUuid: point.uuid })

    marker.point = point
    this.setMarkerCoords(marker, clickEvent)
    planModel.save()
      .catch(err => { this.onError(err) })

    this.setMarkerMode_ = false
    m.redraw()
  }

  onMarkerMove(pointUuid) {
    this.movingPointUuid_ = pointUuid
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    this.handleMarkerMove_ = this.markerMove.bind(this, pointUuid)
    canvas.addEventListener('click', this.handleMarkerMove_, { once: true })
    this.closeContextMenu()
  }

  markerMove(pointUuid, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.getMarker(pointUuid)

    this.setMarkerCoords(marker, clickEvent)
    planModel.save()
      .catch(err => { this.onError(err) })

    this.movingPointUuid_ = ''
    this.updatePlan()
  }

  cancelMarkerEvents() {
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    canvas.removeEventListener('click', this.handleMarkerAddNew_)
    canvas.removeEventListener('click', this.handleMarkerMove_)
    this.setMarkerMode_ = false
    this.movingPointUuid_ = ''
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
    const mMarkers = this.mMarkers_
    point.state = newState
    point.save()
      .catch(err => { this.onError(err) })
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    this.drawCanvasPlan(canvas)
    this.drawMarker(canvas, mMarkers.get(point.uuid))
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
    const container = document.getElementById('plan-body-container')
    const menu = document.getElementById('access-points-menu')
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    const menuRect = menu.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()

    const viewZoneX = menuRect.left - containerRect.left
    const vh = Math.min(
      document.getElementsByTagName('body')[0].clientHeight,
      window.innerHeight,
      document.documentElement.clientHeight
    )
    const viewZoneY = vh - containerRect.top

    if (viewZoneX - planModel.naturalWidth > viewZoneY - planModel.naturalHeight) {
      this.scaleCoeff_ = viewZoneY / planModel.naturalHeight
    } else {
      this.scaleCoeff_ = viewZoneX / planModel.naturalWidth
    }

    canvas.width = viewZoneX
    canvas.height = viewZoneY
  }

  setMarkerCoords(marker, e) {
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    const rect = canvas.getBoundingClientRect()
    const scaleCoeff = this.scaleCoeff_
    const translate = this.translate_

    const pointerX = ((e.x - rect.left)) / scaleCoeff
    const pointerY = ((e.y - rect.top)) / scaleCoeff
    marker.x = this.getNaturalCoord(pointerX, translate.x)
    marker.y = this.getNaturalCoord(pointerY, translate.y)

    this.updatePlan()
  }

  drawMarker(canvas, marker) {
    const zoomCoeff = this.zoomCoeff_
    const ctx = canvas.getContext('2d')
    const scaleCoeff = this.scaleCoeff_
    const r = marker.diameter / 2
    const img = new Image()
    const elem = document.createElement('div')

    m.render(elem, m(Icon, { name: 'donut-marker', color: AccessPointState.getStateColor(marker.point?.state) || '#000' }))

    const svgElem = elem.querySelector('svg')
    svgElem.setAttribute('width', `${marker.diameter / (scaleCoeff * zoomCoeff)}px`)
    svgElem.setAttribute('height', `${marker.diameter / (scaleCoeff * zoomCoeff)}px`)

    const xml = new XMLSerializer().serializeToString(svgElem)
    const svg64 = btoa(xml)
    const b64Start = 'data:image/svg+xml;base64,'

    img.onload = () => {
      ctx.drawImage(img, marker.x - r, marker.y - r)
    }

    img.src = `${b64Start}${svg64}`
  }

  updatePlan() {
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')

    if (canvas) {
      const mMarkers = this.mMarkers_

      this.drawCanvasPlan(canvas)
      mMarkers.forEach(marker => { this.drawMarker(canvas, marker) })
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
    return m('canvas#access-control-plan-canvas', {
      oncreate: () => {
        this.canvasElem_ = document.getElementById('access-control-plan-canvas')
        this.setScaleCoeff()
        this.setImage()
      },
      onwheel: this.onZoomCanvas.bind(this),
      oncontextmenu: this.onContextMenu.bind(this, 'plan'),
      onmousedown: this.onPanStart.bind(this),
      onmouseup: this.onPanEnd.bind(this),
      onmousemove: this.onPan.bind(this),
      style: { cursor: isPanning ? 'grabbing' : '' }
    })
  }

  createMarkerCards() {
    const mMarkers = this.mMarkers_
    const scaleCoeff = this.scaleCoeff_
    const translate = this.translate_

    return Array.from(mMarkers).map(([, marker]) => {
      const point = marker.point
      if (!point) { return null }
      const isSelected = !this.movingPointUuid_ || (point.uuid === this.movingPointUuid_)

      return m(
        `.card.border-${AccessPointState.getColorName(point.state)}.position-absolute.px-2.py-1${isSelected ? '' : '.opacity-50'}`,
        {
          oncontextmenu: this.onContextMenu.bind(this, 'marker', { point }),
          onwheel: this.onZoomCanvas.bind(this),
          style: {
            left: `${this.getCursorCoord(marker.x, translate.x) * scaleCoeff}px`,
            top: `${this.getCursorCoord(marker.y, translate.y) * scaleCoeff - 42}px`
          }
        },
        [
          m('.d-flex.align-items-center.text-truncate', [
            AccessPointState.getIcon(point.type, point.state),
            m('.ml-2', point.name)
          ])
        ]
      )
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

  createPointsList(sPointUuids) {
    const isEditable = this.isEditable_
    const mMarkers = this.mMarkers_
    const mPoints = this.mPoints_

    return m('', [
      [...sPointUuids].map(pointUuid => {
        const point = mPoints.get(pointUuid)
        return m('.card.p-3.mb-3.flex-column', { key: `access-point-menu-item-${point.uuid}` }, [
          m('.h6', point.name),
          m('.d-flex.mx-2', [
            // isEditable && m('button.btn.btn-outline-dark.d-flex.align-items-center.p-0.px-2.mr-2', {
            //   type: 'button',
            //   disabled: !this.imageModel_.image_data || mMarkers.has(point.uuid),
            //   onclick: this.onMarkerAddNew.bind(this, point),
            // }, m('i.fas.fa-map-marker-alt.font-size-24')),
            isEditable && this.createDraggable(point),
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

  createDraggable(point) {
    // const mMarkers = this.mMarkers_
    // const disabled = !this.imageModel_.image_data || mMarkers.has(point.uuid)

    return m(Draggable, {
      styleClass: '',
      cssStyle: 'cursor: move;',
      onmousedown: this.startDrag.bind(this, { point }),
      // onmousedown: this.startDrag.bind(this, mMarkers.get(point.uuid)),
      // onmousedown: () => { drag.isActive = true },
      // onmousedown: event => { this.onDrag(event, backupModel, backupLine, oldLine, oldControllerState || {}) },
      onmouseup: () => { this.endDrag() },
      // onmouseup: () => { this.clearDrag() },
      ondragend: () => { this.endDrag() },
      // ondragend: () => { this.clearDrag() },
      body: [
        m('.btn.btn-outline-dark.d-flex.align-items-center.p-0.px-2.mr-2', {
          // type: 'button',
          // disabled: !this.imageModel_.image_data || mMarkers.has(point.uuid),
          // onclick: this.onMarkerAddNew.bind(this, point),
        }, m('i.fas.fa-map-marker-alt.font-size-24'))
      ]
    })
  }

  createDroppable() {
    const drag = this.drag_
    const canvas = this.canvasElem_
    // const canvas = document.getElementById('access-control-plan-canvas')
    if (!canvas) return null

    return m(Droppable, {
      ondrop: this.markerAddNew.bind(this, drag.data.point),
      // ondrop: (e) => { console.log('ondrop e', e) },
      styleClass: '.position-absolute.border-0',
      cssStyle: `width: ${canvas.width}px; height: ${canvas.height}px; pointer-events: ${drag.isActive ? 'auto' : 'none'};`
    })

    // return m(Droppable, {
    //   ondrop: (e) => { console.log('ondrop e', e) },
    //   styleClass: '.border-0',
    //   body
    // })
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
    const component = document.querySelector(this.componentName_)
    const rect = component?.parentNode.getBoundingClientRect()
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
            m(optStyle, { onclick: this.onMarkerMove.bind(this, point.uuid) }, 'Переместить маркер')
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

  createMarkerCancelEventBtn() {
    return m(
      'button.btn.btn-outline-danger.position-absolute.h-100',
      {
        style: { left: '101%', top: 0 },
        onclick: this.cancelMarkerEvents.bind(this)
      },
      'Отмена'
    )
  }

  createPrompts() {
    return [
      (this.setMarkerMode_ || this.setZonesMode_)
      && m(Prompt, {
        body: [
          m('.h5.mb-0', (this.setMarkerMode_ && 'Отметьте расположение точки прохода')
            || (this.setZonesMode_ && 'Выделите охранную зону кликами')),
          this.createMarkerCancelEventBtn()
        ],
        cssStyle: 'z-index: 100; top: 72vh;'
      }),

      this.movingPointUuid_
      && m(Prompt, {
        body: [m('.h5.mb-0', 'Отметьте новое расположение точки прохода'), this.createMarkerCancelEventBtn()],
        cssStyle: 'z-index: 100; top: 72vh;'
      })
    ]
  }

  componentView() {
    const imgModel = this.imageModel_
    const isEditable = this.isEditable_
    const isLoading = this.isLoading_

    return m('.row', [
      this.createDialog(),
      this.createContextMenu(),

      m('.col-12', [
        this.createHeader(),

        m('.d-flex.justify-content-between#plan-body-container', [
          isLoading
            && m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', m('.spinner-grow.text-secondary')),
          !isLoading && !imgModel.image_data
            && m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', [
              isEditable && this.createUploader(),
              !isEditable && m('.h4.font-weight-bold', 'Изображение не загружено :('),
              this.createPrompts()
            ]),
          !isLoading && imgModel.image_data
            && m('.position-relative.overflow-hidden', [
              isEditable && this.createDroppable(),
              this.createPlan(),
              this.createMarkerCards()
            ]),
          // !isLoading && imgModel.image_data
          // && this.createDroppable(
          //   m('.position-relative.overflow-hidden', [
          //     this.createPlan(),
          //     this.createMarkerCards()
          //   ])
          // ),

          this.createMenu()
        ])
      ]),
    ])
  }
}

export default AccessControlPlan
