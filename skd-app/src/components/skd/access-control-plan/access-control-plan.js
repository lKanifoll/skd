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

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()

    this.planModel_ = {}
    this.planUuid_ = m.route.param('uuid')

    this.floorName_ = ''
    this.buildingName_ = ''

    this.componentName_ = 'access_control_plans'
    this.componentPath_ = `/skd/access_control_plans/${this.planUuid_}`

    this.mBuildings_ = new Map()
    this.sPoints_ = new Set()
    this.pointStateOptions_ = AccessPointState.getEditableStateNames().map(value => ({
      value,
      name: AccessPointState.getRuName(value)
    }))
    this.imageModel_ = {}
    this.naturalSizes_ = {
      width: 0,
      height: 0
    }
    /**  key: AccessPoint.uuid, value: Marker */
    this.mMarkers_ = {}
    this.scaleCoeff_ = 1
    this.contextMenu_ = {
      displayType: '',
      data: {},
      isShown: false
    }
    this.dialog_ = {
      displayType: 'none'
    }

    this.isLoading_ = false
    this.setMarkerMode_ = false
    this.setZonesMode_ = false
    this.movingPointUuid_ = ''

    this.isEditable_ = true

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
    const planUuid = this.planUuid_
    /** points in use uuids */
    const sPointsInUse = new Set()
    const sPoints = this.sPoints_

    window.addEventListener('resize', this.handleResize_)

    AccessControlPlanModel.loadAll()
      .then(planModels => {
        let planModel
        // plans = planModels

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
        const mPoints = new Map()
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
        const mBuildings = this.mBuildings_
        const building = mBuildings.get(this.buildingName_)

        const currentFloor = building.mFloors.get(this.floorName_)
        let currentPoints = []
        if (currentFloor) {
          currentPoints = [...currentFloor.accessPoints]
            .filter(pointUuid => !sPointsInUse.has(pointUuid))
        }

        const currentNoFloor = building.mFloors.get(AccessControlPlanUtils.getNoFloorName())
        let currentPointsNoFloor = []
        if (currentNoFloor) {
          currentPointsNoFloor = [...currentNoFloor.accessPoints]
            .filter(pointUuid => !sPointsInUse.has(pointUuid) && currentPoints.every(uuid => uuid !== pointUuid))
        }

        const noBuildingPoints = []
        mBuildings
          .get(AccessControlPlanUtils.getNoBuildingName())
          ?.mFloors.forEach(floor => {
            floor.accessPoints.forEach(pointUuid => {
              if (!sPointsInUse.has(pointUuid) && currentPoints.every(uuid => uuid !== pointUuid) && currentPointsNoFloor.every(uuid => uuid !== pointUuid)) {
                noBuildingPoints.push(pointUuid)
              }
            })
          })

        currentPoints.forEach(pointUuid => { this.addShownPoint(pointUuid, mPoints) })
        currentPointsNoFloor.forEach(pointUuid => { this.addShownPoint(pointUuid, mPoints) })
        noBuildingPoints.forEach(pointUuid => { this.addShownPoint(pointUuid, mPoints) })

        sPoints.forEach(point => {
          if (mMarkers.has(point.uuid)) { mMarkers.get(point.uuid).point = point }
        })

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

  addShownPoint(pointUuid, mPoints) {
    const sPoints = this.sPoints_
    const showPoint = mPoints.has(pointUuid)

    if (showPoint) { sPoints.add(mPoints.get(pointUuid)) }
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

  onResize() {
    if (this.imageModel_) {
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
        this.setCanvasPlan()
        imageModel.create()
          .catch(err => { this.onError(err) })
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
    this.drawMarker(document.getElementById('access-control-plan-canvas'), mMarkers.get(point.uuid))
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
      this.drawMarker(canvas, marker)
    }
  }

  setMarkerCoordsByClick(marker, clickEvent) {
    const canvas = document.getElementById('access-control-plan-canvas')
    const rect = canvas.getBoundingClientRect()
    const scaleCoeff = this.scaleCoeff_

    const mouseXPos = (clickEvent.x - rect.left)
    const mouseYPos = (clickEvent.y - rect.top)
    marker.x = mouseXPos / scaleCoeff
    marker.y = (mouseYPos - (marker.diameter / 2)) / scaleCoeff

    this.drawMarker(canvas, marker)
  }

  drawMarker(canvas, marker) {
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
        this.drawCanvasBackground(canvas, img)
        Array.from(this.mMarkers_).forEach(([, marker]) => { this.drawMarker(canvas, marker) })
        m.redraw()
      }

      img.onerror = (err) => {
        this.onError(err, 'Ошибка загрузки изображения')
      }

      img.src = this.imageModel_.image_data
    }
  }

  drawCanvasBackground(canvas, img) {
    const rect = canvas.parentNode.getBoundingClientRect()
    const planModel = this.planModel_
    const ctx = canvas.getContext('2d')
    const scaleCoeff = rect.width / planModel.naturalWidth
    this.scaleCoeff_ = scaleCoeff

    canvas.width = planModel.naturalWidth * scaleCoeff
    canvas.height = planModel.naturalHeight * scaleCoeff

    // ctx.drawImage(img, 0, 0, Math.min(rect.width, planModel.naturalWidth), planModel.naturalHeight * (scaleCoeff <= 1 ? scaleCoeff : 1))
    ctx.drawImage(img, 0, 0, rect.width, planModel.naturalHeight * scaleCoeff)
  }

  createPlan() {
    return m('canvas.w-100#access-control-plan-canvas', {
      oncreate: this.setCanvasPlan.bind(this),
      oncontextmenu: this.onContextMenu.bind(this, 'plan')
    })
  }

  createMarkerCards() {
    const mMarkers = this.mMarkers_
    const scaleCoeff = this.scaleCoeff_

    return Array.from(mMarkers).map(([, marker]) => {
      const point = marker.point
      if (!point) { return null }
      const isSelected = !this.movingPointUuid_ || (point.uuid === this.movingPointUuid_)

      return m(
        `.card.border-${AccessPointState.getColorName(point.state)}.position-absolute.px-2.py-1${isSelected ? '' : '.opacity-50'}`,
        {
          oncontextmenu: this.onContextMenu.bind(this, 'marker', { point }),
          style: {
            left: `${marker.x * scaleCoeff}px`,
            top: `${marker.y * scaleCoeff - 42}px`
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

  createMenu() {
    const sPoints = this.sPoints_
    const mMarkers = this.mMarkers_
    const isEditable = this.isEditable_

    return m('.card', { style: { right: 0, width: '350px', height: '72vh' } }, [
      m('.card-body.overflow-auto-y', [
        [...sPoints].map(point => m('.card.p-3.mb-3.flex-column', { key: `access-point-menu-item-${point.uuid}` }, [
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
              onchange: (stateOptions, newState) => { this.onChangePointState(point, newState) }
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
              img && m('.position-relative.w-100.h-100', [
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
