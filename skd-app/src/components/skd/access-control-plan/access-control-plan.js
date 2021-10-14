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

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()

    this.planModel_ = {}
    this.planUuid_ = m.route.param('uuid')
    this.imageModel_ = {}

    this.floorName_ = ''
    this.buildingName_ = ''

    this.componentName_ = 'access_control_plans'
    this.componentPath_ = `/skd/access_control_plans/${this.planUuid_}`

    this.mBuildings_ = new Map()
    this.mPoints_ = new Map()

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

    /**  key: AccessPoint.uuid, value: Marker */
    this.mMarkers_ = {}
    this.scaleCoeff_ = 1
    this.zoomCoeff_ = 1
    this.zoomCoords_ = { x: 0, y: 0 }
    this.contextMenu_ = {
      displayType: '',
      data: {},
      isShown: false
    }
    this.dialog_ = {
      displayType: 'none'
    }

    this.isEditable_ = true
    this.isLoading_ = false
    this.setMarkerMode_ = false
    this.setZonesMode_ = false
    this.movingPointUuid_ = ''

    this.handleResize_ = () => { this.onResize() }
    // this.handleZoomCanvas_ = (e) => { this.onZoomCanvas(e) }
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
    const zoomCoords = this.zoomCoords_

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
        zoomCoords.x = planModel.naturalWidth / 2
        zoomCoords.y = planModel.naturalHeight / 2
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
          this.imageModel_ = new PlanImageModel({ uuid: planUuid })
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

    if (currentFloor) {
      currentFloor.accessPoints.forEach(pointUuid => {
        if (!sPointsInUse.has(pointUuid)) {
          sCurrentPoints.add(pointUuid)
        }
      })
    }

    const currentNoFloor = building.mFloors.get(AccessControlPlanUtils.getNoFloorName())
    if (currentNoFloor) {
      currentNoFloor.accessPoints.forEach(pointUuid => {
        if (!sPointsInUse.has(pointUuid) && !sCurrentPoints.has(pointUuid)) {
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

  onError(err, dsc = `Ошибка ${err.status} при загрузке данных`) {
    if (err.status === 401) { m.route.set('/login', { redirect: this.componentPath_ ? this.componentPath_ : '/' }); return }
    notification.addError({
      header: dsc,
      body: `${err.message}`,
      isAutoRemove: false
    })
  }

  planDelete() {
    const imageModel = this.imageModel_
    const planModel = this.planModel_

    this.isLoading_ = true
    imageModel.delete()
      .then(() => {
        planModel.clear()
        return planModel.save()
      })
      .then(() => { this.isLoading_ = false })
      .catch(err => {
        this.isLoading_ = false
        this.onError(err)
      })
    imageModel.image_data = ''

    this.closeContextMenu()
  }

  getZoomCoord(initCoord, zoomFocusCoord) {
    const zoomCoeff = this.zoomCoeff_
    // return naturalParam / 2 - zoomCoeff * (zoomFocusCoord - initCoord)
    return (zoomFocusCoord * (zoomCoeff - 1) + initCoord) / zoomCoeff
  }

  getNaturalCoord(zoomedCoord, zoomFocusCoord) {
    const zoomCoeff = this.zoomCoeff_
    // return zoomFocusCoord - ((naturalParam / 2) - zoomedCoord) / zoomCoeff
    return zoomFocusCoord - zoomCoeff * (zoomFocusCoord - zoomedCoord)
  }

  onZoomCanvas(e) {
    // const planModel = this.planModel_
    const scaleCoeff = this.scaleCoeff_
    const zoomCoords = this.zoomCoords_
    const canvas = document.getElementById('access-control-plan-canvas')
    // const ctx = canvas.getContext('2d')
    const rect = canvas.getBoundingClientRect()
    e.preventDefault()
    // console.log(e)
    if (e.deltaY > 0) { this.zoomCoeff_ /= 1.2 }
    if (e.deltaY < 0) { this.zoomCoeff_ *= 1.2 }
    // canvas.style.transform = `scale(${this.zoomCoeff_})`
    // this.setScale()
    // ctx.clearRect(0, 0, canvas.width, canvas.height)

    // console.log(e.x, e.y)
    // console.log(e.clientX, e.clientY)

    const mouseXPos = ((e.x - rect.left)) / scaleCoeff
    const mouseYPos = ((e.y - rect.top)) / scaleCoeff

    zoomCoords.x = this.getNaturalCoord(mouseXPos, zoomCoords.x)
    // zoomCoords.x = this.getNaturalCoord(mouseXPos, zoomCoords.x, planModel.naturalWidth)
    zoomCoords.y = this.getNaturalCoord(mouseYPos, zoomCoords.y)

    console.log(zoomCoords)

    // zoomCoords.x = (canvas.width / 2)
    // zoomCoords.x = (canvas.width / 2) / scaleCoeff
    // zoomCoords.x = (this.planModel_.naturalWidth / 2)
    // zoomCoords.y = (canvas.length / 2)
    // zoomCoords.y = (canvas.length / 2) / scaleCoeff
    // zoomCoords.y = (this.planModel_.naturalHeight / 2)
    // zoomCoords.y = (canvas.length / 2) / scaleCoeff

    this.setCanvasPlan()
    m.redraw()
  }

  onResize() {
    if (this.imageModel_) {
      // this.setScale()
      this.setCanvasPlan()
    }
  }

  onLoadImgFromFile(files) {
    if (files.length) {
      const reader = new FileReader()
      const imageModel = this.imageModel_

      reader.onload = () => {
        imageModel.image_data = reader.result
        this.isLoading_ = false
        // this.setScale()
        this.setCanvasPlan()
        imageModel.create()
          .catch(err => { this.onError(err) })
        // TODO протестируй сохранение изначальных размеров
      }

      reader.onerror = (err) => {
        this.onError(err, 'Ошибка загрузки изображения')
      }

      this.isLoading_ = true
      reader.readAsDataURL(files[0])
    }
  }

  onMarkerAddNew(point) {
    this.setMarkerMode_ = true
    const canvas = document.getElementById('access-control-plan-canvas')
    this.handleMarkerAddNew_ = this.markerAddNew.bind(this, point)
    canvas.addEventListener('click', this.handleMarkerAddNew_, { once: true })
  }

  markerAddNew(point, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.addMarker({ pointUuid: point.uuid })

    marker.point = point
    this.setMarkerCoordsByClick(marker, clickEvent)
    planModel.save()
      .catch(err => { this.onError(err) })

    this.setMarkerMode_ = false
    m.redraw()
  }

  onMarkerMove(pointUuid) {
    this.movingPointUuid_ = pointUuid
    const canvas = document.getElementById('access-control-plan-canvas')
    this.handleMarkerMove_ = this.markerMove.bind(this, pointUuid)
    canvas.addEventListener('click', this.handleMarkerMove_, { once: true })
    this.closeContextMenu()
  }

  markerMove(pointUuid, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.getMarker(pointUuid)

    this.setMarkerCoordsByClick(marker, clickEvent)
    planModel.save()
      .catch(err => { this.onError(err) })

    this.movingPointUuid_ = ''
    this.setCanvasPlan()
    m.redraw()
  }

  cancelMarkerEvents() {
    const canvas = document.getElementById('access-control-plan-canvas')
    canvas.removeEventListener('click', this.handleMarkerAddNew_)
    canvas.removeEventListener('click', this.handleMarkerMove_)
    this.setMarkerMode_ = false
    this.movingPointUuid_ = ''
  }

  onMarkerDelete(pointUuid) {
    const planModel = this.planModel_

    planModel.deleteMarker(pointUuid)
    this.setCanvasPlan()
    planModel.save()
      .catch(err => { this.onError(err) })
    this.closeContextMenu()
  }

  onChangePointState(point, newState) {
    const mMarkers = this.mMarkers_
    point.state = newState
    point.save()
      .catch(err => { this.onError(err) })
    const canvas = document.getElementById('access-control-plan-canvas')
    this.drawCanvasPlan(canvas)
    this.drawMarker(canvas, mMarkers.get(point.uuid))
    this.closeContextMenu()
  }

  async onChangeAllPointState(newState) {
    const mMarkers = this.mMarkers_
    const canvas = document.getElementById('access-control-plan-canvas')

    this.closeContextMenu()

    for (const [, marker] of mMarkers) {
      marker.point.state = newState
      await marker.point.save()
        .catch(err => { this.onError(err) })
      this.drawCanvasPlan(canvas)
      this.drawMarker(canvas, marker)
    }
  }

  setMarkerCoordsByClick(marker, clickEvent) {
    const canvas = document.getElementById('access-control-plan-canvas')
    const rect = canvas.getBoundingClientRect()
    const scaleCoeff = this.scaleCoeff_
    // const zoomCoeff = this.zoomCoeff_
    const zoomCoords = this.zoomCoords_
    // const planModel = this.planModel_

    const mouseXPos = ((clickEvent.x - rect.left)) / scaleCoeff
    const mouseYPos = ((clickEvent.y - rect.top)) / scaleCoeff
    marker.x = this.getNaturalCoord(mouseXPos, zoomCoords.x)
    // marker.x = this.getNaturalCoord(mouseXPos, zoomCoords.x, planModel.naturalWidth)
    // marker.x = this.getZoomCoord(mouseXPos, zoomCoords.x, planModel.naturalWidth)
    // marker.x = (mouseXPos * zoomCoeff) / (scaleCoeff)
    // marker.x = mouseXPos / scaleCoeff
    marker.y = this.getNaturalCoord(mouseYPos, zoomCoords.y)
    // marker.y = this.getNaturalCoord(mouseYPos, zoomCoords.y, planModel.naturalHeight)
    // marker.y = this.getZoomCoord(mouseYPos, zoomCoords.y, planModel.naturalHeight)
    // marker.y = (mouseYPos * zoomCoeff) / (scaleCoeff)
    // marker.y = (mouseYPos - (marker.diameter / 2)) / (scaleCoeff * zoomCoeff)
    // marker.y = (mouseYPos - (marker.diameter / 2)) / scaleCoeff

    this.setCanvasPlan()
    this.drawCanvasPlan(canvas)
    this.drawMarker(canvas, marker)
  }

  drawMarker(canvas, marker) {
    // const zoomCoeff = this.zoomCoeff_
    const ctx = canvas.getContext('2d')
    const scaleCoeff = this.scaleCoeff_
    const r = marker.diameter / 2
    const img = new Image()
    const elem = document.createElement('div')

    m.render(elem, m(Icon, { name: 'donut-marker', color: AccessPointState.getStateColor(marker.point?.state) || '#000' }))

    const svgElem = elem.querySelector('svg')
    svgElem.setAttribute('width', `${marker.diameter}px`)
    svgElem.setAttribute('height', `${marker.diameter}px`)

    const xml = new XMLSerializer().serializeToString(svgElem)
    const svg64 = btoa(xml)
    const b64Start = 'data:image/svg+xml;base64,'

    img.onload = () => {
      ctx.drawImage(img, marker.x * scaleCoeff - r, marker.y * scaleCoeff - r)
      // ctx.drawImage(img, marker.x * scaleCoeff * zoomCoeff - r, marker.y * scaleCoeff * zoomCoeff - r)
    }

    img.src = `${b64Start}${svg64}`
  }

  setCanvasPlan() {
    const canvas = document.getElementById('access-control-plan-canvas')
    const planModel = this.planModel_

    if (canvas) {
      const img = new Image()

      img.onload = () => {
        planModel.naturalWidth = img.naturalWidth
        planModel.naturalHeight = img.naturalHeight
        this.drawCanvasPlan(canvas, img)
        Array.from(this.mMarkers_).forEach(([, marker]) => { this.drawMarker(canvas, marker) })
        m.redraw()
      }

      img.onerror = (err) => {
        this.onError(err, 'Ошибка загрузки изображения')
      }

      img.src = this.imageModel_.image_data
    }
  }

  drawCanvasPlan(canvas, img) {
    if (!img) {
      img = new Image()
      img.src = this.imageModel_.image_data
    }

    const rect = canvas.parentNode.getBoundingClientRect()
    const planModel = this.planModel_
    const ctx = canvas.getContext('2d')
    const zoomCoords = this.zoomCoords_
    const zoomCoeff = this.zoomCoeff_
    const scaleCoeff = rect.width / planModel.naturalWidth
    this.scaleCoeff_ = scaleCoeff
    // const scaleCoeff = this.scaleCoeff_

    // canvas.width = planModel.naturalWidth * scaleCoeff * zoomCoeff
    canvas.width = planModel.naturalWidth * scaleCoeff
    // canvas.height = planModel.naturalHeight * scaleCoeff * zoomCoeff
    canvas.height = planModel.naturalHeight * scaleCoeff

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    ctx.scale(zoomCoeff, zoomCoeff)
    // ctx.translate(
    //   -(zoomCoords.x - planModel.naturalWidth / (2 * zoomCoeff)) * scaleCoeff,
    //   -(zoomCoords.y - planModel.naturalHeight / (2 * zoomCoeff)) * scaleCoeff
    // )

    const naturalCenterX = planModel.naturalWidth / 2
    const naturalCenterY = planModel.naturalHeight / 2
    const zoomedCenterX = this.getZoomCoord(naturalCenterX, zoomCoords.x)
    const zoomedCenterY = this.getZoomCoord(naturalCenterY, zoomCoords.y)
    ctx.translate(
      -(zoomedCenterX - naturalCenterX) * scaleCoeff,
      -(zoomedCenterY - naturalCenterY) * scaleCoeff
    )
    // ctx.drawImage(img, 0, 0, Math.min(rect.width, planModel.naturalWidth), planModel.naturalHeight * (scaleCoeff <= 1 ? scaleCoeff : 1))
    ctx.drawImage(img, 0, 0, rect.width, planModel.naturalHeight * scaleCoeff)

    // console.log('zoomCoeff', zoomCoeff)
    // console.log('img', img.width, img.height)
    // console.log('zoomCoords.x', zoomCoords.x, 'zoomCoords.y', zoomCoords.y, 'zoomCoeff', zoomCoeff)
    // console.log('naturalWidth', planModel.naturalWidth, 'naturalHeight', planModel.naturalHeight)

    // ctx.drawImage(
    //   img,
    //   this.getZoomCoord(zoomCoords.x - (planModel.naturalWidth / (2 * zoomCoeff)), zoomCoords.x),
    //   this.getZoomCoord(zoomCoords.y - (planModel.naturalHeight / (2 * zoomCoeff)), zoomCoords.y),
    //   // (planModel.naturalWidth * zoomCoeff),
    //   (planModel.naturalWidth / zoomCoeff),
    //   // (planModel.naturalHeight * zoomCoeff),
    //   (planModel.naturalHeight / zoomCoeff),
    //   0,
    //   0,
    //   // rect.width * zoomCoeff,
    //   rect.width,
    //   // planModel.naturalHeight * scaleCoeff * zoomCoeff
    //   planModel.naturalHeight * scaleCoeff
    // )
  }

  createPlan() {
    return m('canvas.w-100#access-control-plan-canvas', {
      oncreate: () => {
        const zoomCoords = this.zoomCoords_
        const planModel = this.planModel_
        // const canvas = document.getElementById('access-control-plan-canvas')
        zoomCoords.x = planModel.naturalWidth / 2
        // zoomCoords.x = canvas.width / 2
        zoomCoords.y = planModel.naturalHeight / 2
        // zoomCoords.y = canvas.height / 2
        this.setCanvasPlan()
      },
      onwheel: this.onZoomCanvas.bind(this),
      oncontextmenu: this.onContextMenu.bind(this, 'plan')
    })
  }

  createMarkerCards() {
    const mMarkers = this.mMarkers_
    const scaleCoeff = this.scaleCoeff_
    const planModel = this.planModel_
    const zoomCoords = this.zoomCoords_
    const xCenter = zoomCoords.x
    const yCenter = zoomCoords.y

    return Array.from(mMarkers).map(([, marker]) => {
      const point = marker.point
      if (!point) { return null }
      const isSelected = !this.movingPointUuid_ || (point.uuid === this.movingPointUuid_)
      const x = marker.x
      const y = marker.y

      // console.log('x', x, 'y', y)
      // console.log('xCenter', xCenter, 'yCenter', yCenter)

      return m(
        `.card.border-${AccessPointState.getColorName(point.state)}.position-absolute.px-2.py-1${isSelected ? '' : '.opacity-50'}`,
        {
          oncontextmenu: this.onContextMenu.bind(this, 'marker', { point }),
          onwheel: this.onZoomCanvas.bind(this),
          style: {
            left: `${this.getZoomCoord(x, xCenter, planModel.naturalWidth) * scaleCoeff}px`,
            top: `${this.getZoomCoord(y, yCenter, planModel.naturalHeight) * scaleCoeff - 42}px`
          }
        },
        [
          m('.d-flex.align-items-center', [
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
            this.planDelete()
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

    return m('.card', { style: { right: 0, minWidth: '350px', height: '72vh' } }, [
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
            isEditable && m('button.btn.btn-outline-dark.d-flex.align-items-center.p-0.px-2.mr-2', {
              type: 'button',
              disabled: !this.imageModel_.image_data || mMarkers.has(point.uuid),
              onclick: this.onMarkerAddNew.bind(this, point),
            }, m('i.fas.fa-map-marker-alt.font-size-24')),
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
    const showDivider = isEditable && !!mMarkers.size

    switch (type) {
      case 'plan':
        options = [
          ...optionsArr.map(stateName => {
            if ([...mMarkers].every(([, marker]) => marker.point.state === stateName)) return null
            return m(
              optStyle,
              { onclick: this.onChangeAllPointState.bind(this, stateName) },
              m('.d-flex.justify-content-start', [
                AccessPointState.getStateIcon(stateName),
                m('.ml-3', `${changeStateOptions[stateName]} везде`)
              ])
            )
          }),
          showDivider && optionsArr.length && m('.dropdown-divider'),
          isEditable && m(optStyle, { onclick: () => { this.dialog_.displayType = 'planDeleteWarning' } }, 'Удалить план')
        ]
        break

      case 'marker':
        options = [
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
          showDivider && m('.dropdown-divider'),
          isEditable && m(optStyle, { onclick: this.onMarkerDelete.bind(this, point.uuid) }, 'Удалить маркер'),
          isEditable && m(optStyle, { onclick: this.onMarkerMove.bind(this, point.uuid) }, 'Переместить маркер')
        ]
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
    const img = this.imageModel_.image_data
    const isEditable = this.isEditable_

    return m('.row', [
      this.createDialog(),
      this.createContextMenu(),

      m('.col-12', [
        this.createHeader(),

        m('.d-flex.justify-content-between', [
          this.isLoading_
            ? m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', m('.spinner-grow.text-secondary'))
            : m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', [
              !img && isEditable && this.createUploader(),
              !img && !isEditable && m('.h4.font-weight-bold', 'Изображение не загружено :('),
              img && m('.position-relative.overflow-hidden.w-100.h-100', [
                this.createPlan(),
                this.createMarkerCards()
              ]),

              this.createPrompts()
            ]),
          this.createMenu()
        ])
      ])
    ])
  }
}

export default AccessControlPlan
