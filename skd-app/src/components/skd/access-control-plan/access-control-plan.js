import m from 'mithril'
import notification from '../../../services/notification'
import sse from '../../../services/sse-listener'
import NotificationEventModel from '../../../models/notification-event'
import BasicComponent from '../../common/basic-component'
import AccessPoints from '../../../models/access-point-v2/access-point'
import AccessControlPlanUtils from './utils'
import AccessPointState from './access-point-state'
import AccessControlPlanModel from '../../../models/access-control-plan/access-control-plan'
import PlanImageModel from '../../../models/access-control-plan/plan-image'
import SelectInput from '../../common/controls/select-input'
import CustomDropdown from '../../common/custom-dropdown'
import CustomDialog from '../../common/custom-dialog'
import Icon from '../../common/icon'
import Draggable from '../../common/drag-n-drop/draggable'
import Droppable from '../../common/drag-n-drop/droppable'
import ExpandArrow from '../../common/graphic-elements/expand-arrow'
import DeviceManagement from '../../../models/device-management'
import DeviceModel from '../../../models/device'
import AuthService from '../../../services/auth'
import Util from '../../../utils/util'

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()

    this.componentName_ = 'access_control_plans'
    this.pathPrefix_ = 'skd/'
    this.isEditable_ = true
    this.isMenuOpened_ = true

    this.planModel_ = {}
    this.mPlanModels_ = new Map()
    this.planUuid_ = m.route.param('uuid')
    this.componentPath_ = `/${this.pathPrefix_}${this.componentName_}/${this.planUuid_}`
    this.imageModel_ = {}
    this.image_ = new Image()

    this.floorName_ = ''
    this.buildingName_ = ''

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
    this.pointStateOptions_ = []
    this.turnstileStateOptions_ = AccessPointState.getEditableStateNames().map(value => {
      const option = {
        value,
        name: AccessPointState.getRuName(value)
      }

      if (value !== 'UNBLOCKED_SIDE_B' && value !== 'UNBLOCKED_SIDE_A') {
        this.pointStateOptions_.push(option)
      }

      return option
    })

    this.scaleCoeff_ = 1
    this.zoomCoeff_ = 1
    this.zoomFactor_ = 1.05
    this.zoomFocus_ = { x: 0, y: 0 }
    this.translate_ = { x: 0, y: 0 }
    this.panTranslate_ = { x: 0, y: 0 }
    this.panStart_ = { x: 0, y: 0 }

    // devices
    /** пока используются только замки, поэтому остальное закомменчено */
    // this.readers_ = []
    // this.inputs_ = []
    this.locks_ = []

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

    this.isLoading_ = false
    this.isPanning_ = false
    this.setZonesMode_ = false
    this.movingPointUuid_ = ''
    this.movingExtraMarkerElem_ = null

    this.canvasElem_ = null

    this.accessPointID = {}
    this.failurePointID = {}
    this.reconnectPointID = {}
    this.points_free_way_state = {}

    this.handleResize_ = () => { this.onResize() }
    this.handleSSE_ = (data) => { this.onSSE(data) }
    this.sseAlertsHandler = this.sseAlertsHandler.bind(this)
    this.sseHardwareHandler = this.sseHardwareHandler.bind(this)
    this.sseFailureHandler = this.sseFailureHandler.bind(this)
  }

  onupdate() {
    this.checkAlertStatus()
    this.checkFailureStatus()
  }

  oninit() {
    this.isLoading_ = true
    this.planUuid_ = m.route.param('uuid')

    super.oninit()

    sse.subscribe(NotificationEventModel.TYPE, this.handleSSE_)
    sse.subscribe('alerts', this.sseAlertsHandler)
    sse.subscribe('hardware', this.sseHardwareHandler)
    sse.subscribe('failure', this.sseFailureHandler)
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
      .then(() => this.loadDevices())
      .catch(err => {
        this.onError(err)
        this.isLoading_ = false
        m.redraw()
      })

    this.getAccessPointsWithAlertState()
    AccessPoints.loadAllFailurePoints()
      .then(failurePoints => {
        failurePoints.forEach(({ uuid }) => {
          this.failurePointID[uuid] = true
        })
      })
  }

  onremove() {
    super.onremove()
    window.removeEventListener('resize', this.handleResize_)
    sse.unsubscribe(NotificationEventModel.TYPE, this.handleSSE_)
    sse.unsubscribe('alerts', this.sseAlertsHandler)
    sse.unsubscribe('hardware', this.sseHardwareHandler)
  }

  /**
   * Alerts handle
   */

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (event.type === 'ALERT') this.accessPointID[event.access_point_uuid] = true
    if (event.type === 'INFO') this.accessPointID[event.access_point_uuid] = false
  }

  sseFailureHandler(event) {
    event = JSON.parse(event)
    if (this.failurePointID[event.access_point]) {
      this.reconnectPointID[event.access_point] = false
    } else {
      this.reconnectPointID[event.access_point] = true
    }

    this.failurePointID[event.access_point] = event.is_failure_point
  }

  checkFailureStatus() {
    for (const id in this.failurePointID) {
      const el = document.getElementById(id)
      if (!el) continue
      if (this.failurePointID[id]) {
        el.classList.add('access-control-plan-point_failure-state')
        el.classList.remove('access-control-plan-point_reconnect-state')
      } else {
        if (this.reconnectPointID[id]) return

        el.classList.remove('access-control-plan-point_failure-state')
        el.classList.add('access-control-plan-point_reconnect-state')
        delete this.failurePointID[id]
      }
    }
  }

  checkAlertStatus() {
    for (const id in this.accessPointID) {
      const el = document.getElementById(id)
      if (!el) continue
      if (this.accessPointID[id]) el.classList.add('access-control-plan-point_alert-state')
      if (!this.accessPointID[id]) el.classList.remove('access-control-plan-point_alert-state')
    }
  }

  getAccessPointsWithAlertState() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points?alert_state=true',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => res.forEach(access_point => { this.accessPointID[access_point.uuid] = true }))
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

  /**
   * Hardware handle
   * Access Control Plan - отображение анимации при разрежении прохода на графплане
   */

  sseHardwareHandler(event) {
    event = JSON.parse(event)
    if (event.is_device_event) this.deviceEventHandler(event)
  }

  deviceEventHandler(event) {
    const id = event.access_point
    if (event.description === 'Output is active' && this.points_free_way_state[id]) this.addPointFreeWayAnimation(id)
    if (event.description === 'Output is inactive') this.removePointFreeWayAnimation(id)
  }

  addPointFreeWayAnimation(id) {
    const el = document.getElementById(id)
    if (el) el.classList.add('js-add-free-way-animation')
    this.removePointFreeWayState(id)
  }

  removePointFreeWayAnimation(id) {
    const el = document.getElementById(id)
    if (el) el.classList.remove('js-add-free-way-animation')
    this.removePointFreeWayState(id)
  }

  setPointFreeWayState(id) { this.points_free_way_state[id] = true }

  removePointFreeWayState(id) { this.points_free_way_state[id] = false }

  /** *********************************** */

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
        this.mMarkers_ = planModel.mMarkers
        this.buildingName_ = planModel.building || AccessControlPlanUtils.getNoBuildingName()
        this.floorName_ = planModel.floor || AccessControlPlanUtils.getNoFloorName()
        return AccessPoints.loadAll()
      })
      .then(points => {
        const mMarkers = this.mMarkers_
        points.forEach(point => { mPoints.set(point.uuid, point) })

        /** set full buildings structure */
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points, {
          pointsTagIterationCb: (point, mBuilds, tag) => {
            const [floorName, buildingName] = AccessControlPlanUtils.getNamesFromTag(tag)
            const building = mBuilds.get(buildingName)
            const floor = building?.mFloors.get(floorName)

            if (sPointsInUse.has(point.uuid) || this.mMarkers_.has(point.uuid)) {
              AccessControlPlanUtils.addPointState(building, point)
              AccessControlPlanUtils.addPointState(floor, point)
            }
            AccessControlPlanUtils.addPoint(building, point)
            AccessControlPlanUtils.addPoint(floor, point)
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

  loadDevices() {
    return DeviceModel.loadAll()
      .then(devices => {
        devices.forEach(device => {
          device.subdevices.forEach(subdev => {
            /** пока используются только замки, поэтому остальное закомменчено */
            switch (subdev.type) {
              // case 'reader': this.readers_.push(subdev); break
              // case 'button':
              // case 'open_sensor':
              // case 'input': this.inputs_.push(subdev); break
              case 'lock': this.locks_.push(subdev); break
              default: break
            }
          })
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
    let type = args.length > 1 ? args[0] : null
    let data = args.length > 2 ? args[1] : null
    const e = args[args.length - 1]
    const contextMenu = this.contextMenu_

    e.preventDefault()

    if (!type) {
      const elem = document.elementFromPoint(e.clientX, e.clientY)
      const markerCard = elem.closest('.marker-card-elem')
      const planElem = elem.closest('#access-control-plan-canvas')

      if (markerCard) {
        type = 'marker'
        const marker = this.mMarkers_.get(markerCard.id)
        data = { point: marker.point }
      } else if (planElem) {
        type = 'plan'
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

  onError(err, dsc = `Ошибка ${err?.status || ''} при загрузке данных`) {
    if (err?.status === 401) { m.route.set('/login', { redirect: this.componentPath_ ? this.componentPath_ : '/' }); return }
    notification.addError({
      header: dsc,
      body: `${err?.message || ''}`,
      isAutoRemove: false
    })
  }

  onCloseOpenMenu() {
    this.isMenuOpened_ = !this.isMenuOpened_
    this.onResize()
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
      const image_size = files[0].size
      const imageModel = this.imageModel_

      reader.onload = async () => {
        const loaded_image = reader.result
        const image = await this.compressImage(loaded_image, image_size)
        imageModel.image_data = image
        this.isLoading_ = false
        this.setImage()

        imageModel.create().then(() => {
          m.route.set(m.route.get(), { key: Date.now() })
        })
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

  setImage() {
    const planModel = this.planModel_
    const image = this.image_

    image.onload = () => {
      if (
        planModel.naturalWidth !== image.naturalWidth
        || planModel.naturalHeight !== image.naturalHeight
      ) {
        this.isLoading_ = true
        planModel.naturalWidth = image.naturalWidth
        planModel.naturalHeight = image.naturalHeight
        planModel.save().then(() => {
          m.route.set(m.route.get(), { key: Date.now() })
        })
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
        .then(() => this.updateState())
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
      .then(() => this.updateState())
      .catch(err => { this.onError(err) })
    this.closeContextMenu()
  }

  onChangePointState(point, newState) {
    if (this.failurePointID[point.uuid]) {
      notification.addError({
        header: '',
        body: 'Команда не выполнена по причине неисправности компонентов точки доступа',
        isAutoRemove: true
      })
    } else {
      point.state = newState
      point.save()
        .catch(err => { this.onError(err) })
      const canvas = this.canvasElem_
      this.drawCanvasPlan(canvas)
      this.closeContextMenu()
    }
  }

  async onChangeAllPointState(newState) {
    const mMarkers = this.mMarkers_

    this.closeContextMenu()
    for (const [, marker] of mMarkers) {
      if (this.failurePointID[marker.point.uuid]) {
        notification.addError({
          header: '',
          body: `Команда не выполнена по причине неисправности компонентов точки доступа: ${marker.point.name}`,
          isAutoRemove: true
        })
      } else {
        marker.point.state = newState
        await marker.point.save()
          .catch(err => { this.onError(err) })
      }
    }
    this.updatePlan()
  }

  setScaleCoeff() {
    const isMenuOpened = this.isMenuOpened_
    const planModel = this.planModel_
    const menuHeader = document.getElementById('menu-header')
    const canvasColumn = document.getElementById('plan-column')
    const canvas = this.canvasElem_
    const canvasColumnRect = canvasColumn.getBoundingClientRect()
    const menuHeaderRect = menuHeader.getBoundingClientRect()

    const vh = Math.min(
      window.innerHeight,
      document.documentElement.clientHeight
    )
    const viewZoneHeight = vh - canvasColumnRect.top - 35
    const viewZoneWidth = isMenuOpened
      ? menuHeaderRect.left - canvasColumnRect.left - 35
      : menuHeaderRect.right - canvasColumnRect.left - 35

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

    const pointerX = (e.x - rect.left) / scaleCoeff + pointerOffset.x
    const pointerY = (e.y - rect.top) / scaleCoeff + pointerOffset.y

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

  isMarkerVisible(left, top) {
    const canvas = this.canvasElem_

    return !!(
      canvas
      && (
        (left > 0 && left < canvas.width)
        && (top > 0 && top < canvas.height)
      )
    )
  }

  createPlan() {
    const isPanning = this.isPanning_
    return m('canvas.position-absolute#access-control-plan-canvas.z-index-100', {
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
  }

  createMarkers() {
    const mMarkers = this.mMarkers_

    return Array.from(mMarkers).map(([, marker]) => {
      const point = marker.point
      if (!point) { return null }

      return m('', [
        this.createMarkerCard(marker),
        this.createDonutMarker(marker),
      ])
    })
  }

  createMarkerCard(marker, shouldPositioned = true) {
    const point = marker.point
    const translate = this.translate_
    const scaleCoeff = this.scaleCoeff_
    const isSelected = !this.movingPointUuid_ || (point.uuid === this.movingPointUuid_)
    const left = this.getCursorCoord(marker.x, translate.x) * scaleCoeff
    const top = this.getCursorCoord(marker.y, translate.y) * scaleCoeff
    const markerRadius = marker.diameter / 2

    if (!this.isMarkerVisible(left, top)) {
      return null
    }

    return m(
      `${shouldPositioned ? '.position-absolute' : ''}${isSelected ? '' : '.opacity-50'}.z-index-100.marker-card-elem.bg-white.access-control-plan-point`,
      {
        id: `${point.uuid}`,
        oncontextmenu: this.onContextMenu.bind(this, 'marker', { point }),
        onwheel: this.onZoomCanvas.bind(this),
        style: shouldPositioned
          ? {
            left: `${left + markerRadius}px`,
            top: `${top - 45}px`
          }
          : {}
      },
      [
        m('div', { class: 'access-control-plan-point__alert' }),
        m('div', { class: 'access-control-plan-point__failure' }),
        m('div', { class: 'access-control-plan-point__reconnect' }),
        m(
          '.card.border-dark.z-index-100.w-100.h-100.px-2.py-1',
          { style: { backgroundColor: `rgba(${AccessPointState.getStateColorRGB(point.state).join(',')}, .15)` } },
          [
            m('.d-flex.align-items-center.text-truncate', [
              AccessPointState.getIconByName('walking', point.state, { styleClass: '.plan-point-icon__walking' }),
              AccessPointState.getIcon(point.type, point.state, { styleClass: '.plan-point-icon__state' }),
              m('.ml-2', point.name)
            ])
          ]
        ),
        m('.access-control-plan-point__free-way', m('.access-control-plan-point__free-way-box'))
      ]
    )
  }

  createDonutMarker(marker, offsetCoords = { x: 0, y: 0 }) {
    const translate = this.translate_
    const scaleCoeff = this.scaleCoeff_
    const r = marker.diameter / 2
    const markerScale = marker.diameter / 24
    const left = this.getCursorCoord(marker.x, translate.x) * scaleCoeff + offsetCoords.x
    const top = this.getCursorCoord(marker.y, translate.y) * scaleCoeff + offsetCoords.y

    if (!this.isMarkerVisible(left, top)) {
      return null
    }

    return m(Icon, {
      name: 'donut-marker',
      color: AccessPointState.getStateColor(marker.point?.state) || '#000',
      styleClass: '.position-absolute.z-index-100',
      onwheel: this.onZoomCanvas.bind(this),
      cssStyle: {
        left: `${left}px`,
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

  createAccessPointStateBar(areaState) {
    return m('.row.justify-content-end.flex-wrap.g-1', [
      areaState.names.map((stateName, i) => m('.col-auto', [
        this.createBadge(
          stateName,
          i === 0 && AccessPointState.getColorName(stateName),
          areaState[stateName].size
        )
      ]))
    ])
  }

  createBadge(stateName, colorName, num, style) {
    return m(
      `.badge.py-2.badge-${AccessPointState.getStyleClass(stateName) || 'secondary'}${style || ''}`,
      { title: `${AccessPointState.getRuName(stateName)}`, style: 'color:#FFF;' },
      [
        m('.d-flex.align-items-center', [
          AccessPointState.getStateIcon(stateName, { color: '#FFF', size: 'Small' }),
          num && m('.ml-1', num)
        ])
      ]
    )
  }

  createBuildingContextMenu() {
    const mBuildings = this.mBuildings_
    const buildingName = this.buildingName_

    return m('.w-100#building-menu.dropdown-menu.overflow-auto-y.shadow-sm', {
      style: { maxHeight: '75vh', minWidth: '100%' }
    }, [
      [...mBuildings].map(([bName, b], i) => {
        if (bName === buildingName) return null
        return m('', [
          m('.d-flex.justify-content-between.align-items-center.dropdown-item.py-1', {
            onclick: () => {
              const uuid = [...b.mFloors][0][1].planUuid
              const path = `${this.componentPath_.slice(0, this.componentPath_.lastIndexOf('/'))}/:uuid`
              m.route.set(path, { uuid, key: Date.now(), isMenuOpened_: this.isMenuOpened_ })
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

  createMenu() {
    const isMenuOpened = this.isMenuOpened_
    return m('.col-4.position-relative.pl-0#menu-column', [
      this.createMenuExpandArrow(),
      this.createMenuHeader(),
      m('.position-relative', [
        isMenuOpened ? this.createMenuBody() : null
      ]),
    ])
  }

  createMenuHeader() {
    const buildingName = this.buildingName_
    const floorName = this.floorName_

    return m('.card.z-index-1010#menu-header', [
      m('.card-header.position-relative', [
        m('.d-flex.justify-content-between.align-items-center', [
          m('h5.text-truncate.mb-0', m('strong', `${buildingName}${this.isMenuOpened_ ? '' : `, ${floorName}`}`)),
          m('button.btn.btn-outline-dark', {
            onclick: () => {
              document.getElementById('building-menu').classList.toggle('show')
            }
          }, [
            m('i.far.fa-building.font-size-24')
          ])
        ]),
        this.createBuildingContextMenu()
      ])
    ])
  }

  createMenuBody() {
    const mBuildings = this.mBuildings_
    const buildingName = this.buildingName_
    const building = mBuildings.get(buildingName)
    const mFloors = building?.mFloors || []
    const sCurrentPoints = this.sCurrentPoints_
    const sCurrentPointsNoFloor = this.sCurrentPointsNoFloor_
    const sPointsNoBuilding = this.sPointsNoBuilding_

    return m('.card.position-absolute.overflow-auto-y.border-top-0.animate__animated.animate__faster.animate__fadeInRight#menu-body.z-index-1000', {
      onbeforeremove: (vnode) => {
        vnode.dom.classList.add('animate__fadeOutRight')
        return new Promise(resolve => {
          setTimeout(resolve, 500)
        })
      },
      style: { maxHeight: '75vh' }
    }, [
      m('.card-body', [
        [...mFloors].sort(([floorNameA], [floorNameB]) => floorNameB.split(' ')[1] - floorNameA.split(' ')[1])
          .map(([floorName]) => {
            const list = []
            if (sCurrentPoints.size) { list.push(this.createFloorPointsList(sCurrentPoints)) }
            if (sCurrentPointsNoFloor.size) { list.push(this.createFloorPointsList(sCurrentPointsNoFloor)) }
            if (sPointsNoBuilding.size) { list.push(this.createFloorPointsList(sPointsNoBuilding)) }
            return this.createFloorAccordion(floorName, list)
          })
      ])
    ])
  }

  createMenuExpandArrow() {
    const isMenuOpened = this.isMenuOpened_
    return m('label.btn.btn-light.position-absolute.z-index-1010', {
      type: 'button',
      style: { left: '-50px', top: '16px', borderColor: 'rgba(0, 0, 0, 0.125)' },
      onclick: this.onCloseOpenMenu.bind(this),
      title: isMenuOpened ? 'Свернуть' : 'Развернуть'
    }, [
      m(ExpandArrow, {
        isExpanded: isMenuOpened,
        icon: '.fas.fa-chevron-',
        openName: 'right',
        closeName: 'left',
        style: {
          width: '16px',
          height: '16px',
          verticalAlign: 'middle',
          textAlign: 'center',
        }
      })
    ])
  }

  createFloorAccordion(name, list) {
    const isOpened = name === this.floorName_
    const floor = this.mBuildings_.get(this.buildingName_).mFloors.get(name)

    return m('ul.list-group.list-group-flush', [
      m(`.li.list-group-item${!isOpened ? '.list-group-item-action' : ''}.px-1`, [
        m('.row.justify-content-end', [
          m('.col-12', {
            style: { cursor: isOpened ? '' : 'pointer' },
            onclick: () => {
              if (!isOpened) {
                const uuid = floor.planUuid
                const path = `${this.componentPath_.slice(0, this.componentPath_.lastIndexOf('/'))}/:uuid`
                m.route.set(path, { uuid, key: Date.now(), isMenuOpened_: this.isMenuOpened_ })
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

  createFloorPointsList(sPointUuids) {
    const isEditable = this.isEditable_
    const mMarkers = this.mMarkers_
    const mPoints = this.mPoints_

    return [...sPointUuids].map(pointUuid => {
      const point = mPoints.get(pointUuid)
      const isDragDisabled = !this.imageModel_.image_data || mMarkers.has(point.uuid)

      return m('.form-row.align-items-center.mb-2', [
        m('.col-12', m('strong', point.name)),

        isEditable && !isDragDisabled && m('.col-auto', this.createDraggablePoint(point)),
        isEditable && isDragDisabled && m('.col-auto', this.createBadge(point.state, null, null, '.px-2')),
        !isEditable && m('.col-auto', this.createBadge(point.state, null, null, '.px-2')),

        m('.col-10 ', [
          m(SelectInput, {
            options: point.point.type === 'turnstile' || point.point.type === 'turnstile_with_card_box' ? this.turnstileStateOptions_ : this.pointStateOptions_,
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

  createDraggablePoint(point) {
    return m(Draggable, {
      styleClass: '',
      cssStyle: 'cursor: move;',
      onmousedown: this.startDrag.bind(this, { point }),
      onmouseup: () => { this.endDrag() },
      ondragend: () => { this.endDrag() },
      body: [
        m('i.fas.fa-map-marker-alt.font-size-24', { style: 'width: 32px;' })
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
      const markerRadius = marker.diameter / 2

      if (!this.isMarkerVisible(left, top)) {
        return null
      }

      return m('', [
        m(Draggable, {
          cssStyle: {
            position: 'absolute',
            cursor: 'move',
            left: `${left + markerRadius}px`,
            top: `${top - 45}px`
          },
          styleClass: '.z-index-100',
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
            this.movingExtraMarkerElem_ = this.createDonutMarker(marker, { x: offsetX, y: offsetY })
          },
          onmouseup: () => { this.endDrag(); this.movingPointUuid_ = ''; this.movingExtraMarkerElem_ = null },
          ondragend: () => { this.endDrag(); this.movingPointUuid_ = ''; this.movingExtraMarkerElem_ = null },
          body: this.createMarkerCard(marker, false)
        }),
        this.createDonutMarker(marker)
      ])
    })
  }

  createDroppablePlanWrapper() {
    const drag = this.drag_
    const canvas = this.canvasElem_
    if (!canvas) return null

    return m(Droppable, {
      ondrop: this.movingPointUuid_ ? this.markerMove.bind(this, this.movingPointUuid_) : this.markerAddNew.bind(this, drag.data.point),
      styleClass: '.position-absolute.z-index-100.border-0',
      cssStyle: `width: ${canvas.width}px; height: ${canvas.height}px; pointer-events: ${drag.isActive ? 'auto' : 'none'};`
    })
  }

  createUploader() {
    return m('label.btn.btn-outline-success', [
      'Выберите изображение',
      m('input', {
        style: { display: 'none' },
        type: 'file',
        onchange: event => { if (event.target.files.length) { this.onLoadImgFromFile(event.target.files) } }
      })
    ])
  }

  createContextMenu() {
    const planModel = this.planModel_
    const isEditable = this.isEditable_
    const contextMenu = this.contextMenu_
    const rect = this.canvasElem_?.getBoundingClientRect()
    const e = contextMenu.data.event

    const showWithoutMarkers = isEditable ? true : !!planModel.mMarkers.size

    return (
      contextMenu.isShown && showWithoutMarkers && m(CustomDropdown, {
        id: 'access-control-plan-dropdown',
        cssStyle: 'top: unset; min-width: 400px;',
        body: this.createContextMenuBody(contextMenu.displayType),
        on_close_cb: this.closeContextMenu.bind(this),
        on_wrapper_context_menu: this.onContextMenu.bind(this),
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
    const locks = this.locks_

    const changeStateOptions = {
      NORMAL: 'Поставить на дежурство', GUARDED: 'Поставить на охрану', BLOCKED: 'Заблокировать', BLOCKED_SIDE_A: 'Заблокировать сторону А', BLOCKED_SIDE_B: 'Заблокировать сторону B', UNBLOCKED: 'Разблокировать'
    }

    const optionsArr = Object.keys(changeStateOptions)

    let lockDeviceModel
    if (point) {
      lockDeviceModel = locks.find(lock => lock.id === point.point.lock)
    }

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
        if (point.point.type === 'turnstile' || point.point.type === 'turnstile_with_card_box') {
          changeStateOptions.UNBLOCKED_SIDE_A = 'Разблокировать сторону А'
          changeStateOptions.UNBLOCKED_SIDE_B = 'Разблокировать сторону B'
        }

        options = isEditable
          ? [
            m(optStyle, { onclick: this.onMarkerDelete.bind(this, point.uuid) }, 'Удалить маркер'),
          ]
          : [
            ...Object.keys(changeStateOptions).map(stateName => {
              if (point.state === stateName) return null
              return m(
                optStyle,
                { onclick: this.onChangePointState.bind(this, point, stateName) },
                m('.d-flex.justify-content-start', [
                  AccessPointState.getIcon(point.type, stateName),
                  m('.ml-3', changeStateOptions[stateName])
                ])
              )
            }),
            lockDeviceModel && m('.dropdown-divider'),
            lockDeviceModel && m(
              optStyle,
              {
                onclick: () => {
                  DeviceManagement.sendPassEvent({
                    subdev_type: lockDeviceModel.type,
                    device_addr: lockDeviceModel.device.address,
                    subdev_addr: lockDeviceModel.address,
                    controller: lockDeviceModel.device.controller
                  })
                    .then(() => {
                      this.setPointFreeWayState(point.uuid)
                    })
                    .catch(this.onError)
                  this.closeContextMenu()
                }
              },
              m('.d-flex.justify-content-start', [
                DeviceManagement.getEventIcon('pass'),
                m('.ml-3', DeviceManagement.getRuName('pass'))
              ])
            )
          ]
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

      isLoading
        && m('.col.position-relative.d-flex.justify-content-center.align-items-center.pr-0', m('.spinner-grow.text-secondary')),
      !isLoading && !imgModel.image_data
        && m('.col.position-relative.d-flex.justify-content-center.align-items-center.pr-0', [
          isEditable && this.createUploader(),
          !isEditable && m('.h4.font-weight-bold', 'Изображение не загружено :('),
        ]),
      !isLoading && imgModel.image_data
        && m('.col.position-relative.h-100.pr-0#plan-column', [
          this.createContextMenu(),
          this.createPlan(),
          isEditable && this.createDroppablePlanWrapper(),
          isEditable ? this.createDraggableMarkers() : this.createMarkers(),
          this.movingExtraMarkerElem_
        ]),
      this.createMenu()
    ])
  }
}

export default AccessControlPlan
