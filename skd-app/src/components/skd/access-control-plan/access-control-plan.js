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
    this.componentPath_ = `/skd/access_control_plan/${this.planUuid_}`

    this.mBuildings_ = new Map()
    this.points_ = []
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

    this.handleResize_ = () => { this.onResize() }
    this.handleMarkerAddNew_ = () => {}
    this.handleMarkerMove_ = () => {}
  }

  oninit() {
    this.isLoading_ = true
    super.oninit()
    const planUuid = this.planUuid_

    AccessControlPlanModel.load(planUuid)
      .then(planModel => {
        this.planModel_ = planModel
        this.mMarkers_ = this.planModel_.markersMap
        this.buildingName_ = planModel.building || AccessControlPlanUtils.getNoBuildingName()
        this.floorName_ = planModel.floor || AccessControlPlanUtils.getNoFloorName()
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.mBuildings_ = AccessControlPlanUtils.getBuildingMap(points)
        const building = this.mBuildings_.get(this.buildingName_)

        const currentPoints = building.mFloors.get(this.floorName_)?.accessPoints || []

        const currentPointsNoFloor = building.mFloors
          .get(AccessControlPlanUtils.getNoFloorName())
          ?.accessPoints
          .filter(pointUuid => currentPoints.every(uuid => uuid !== pointUuid))
          || []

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

        this.points_.forEach(point => {
          if (this.mMarkers_.has(point.uuid)) { this.mMarkers_.get(point.uuid).point = point }
        })
      })
      .catch(err => {
        this.onError(err)
      })
  }

  oncreate() {
    super.oncreate()
    const planUuid = this.planUuid_

    window.addEventListener('resize', this.handleResize_)

    PlanImageModel.load(planUuid)
      .then(imageModel => {
        if (imageModel) {
          this.imageModel_ = imageModel
        } else {
          this.imageModel_ = new PlanImageModel({ uuid: planUuid })
        }
        this.isLoading_ = false
      })
      .catch(err => {
        this.isLoading_ = false
        this.onError(err)
      })
  }

  onremove() {
    super.onremove()
    window.removeEventListener('resize', this.handleResize_)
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
    contextMenu.data = data
    m.redraw()

    const dropdown = document.getElementById('access-control-plan-dropdown')
    const style = dropdown.style

    style.left = `${e.pageX}px`
    style.top = `${e.pageY}px`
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
        notification.addError({
          header: `Ошибка ${err.status} загрузки изображения`,
          body: `${err.message}`
        })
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

    this.setMarkerCoordsByClick(marker, clickEvent)
    planModel.save()
    marker.point = point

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
    this.closeContextMenu()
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

    m.render(elem, m(Icon, { name: 'donut-marker', color: 'green' }))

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
        notification.addError({
          header: 'Ошибка загрузки изображения',
          body: `${err}`
        })
      }

      img.src = this.imageModel_.image_data
    }
  }

  drawCanvasBackground(canvas, img) {
    const rect = canvas.parentNode.getBoundingClientRect()
    const planModel = this.planModel_
    const scaleCoeff = rect.width / planModel.naturalWidth
    this.scaleCoeff_ = scaleCoeff
    const ctx = canvas.getContext('2d')

    canvas.width = rect.width
    canvas.height = rect.height

    ctx.drawImage(img, 0, 0, planModel.naturalWidth * scaleCoeff, planModel.naturalHeight * scaleCoeff)
  }

  createPlan() {
    return m('canvas.w-100.h-100#access-control-plan-canvas', {
      oncreate: this.setCanvasPlan.bind(this),
      oncontextmenu: this.onContextMenu.bind(this, 'plan')
    })
  }

  createMarkerCards() {
    const mMarkers = this.mMarkers_
    const scaleCoeff = this.scaleCoeff_

    return Array.from(mMarkers).map(([, marker]) => {
      const isSelected = !this.movingPointUuid_ || (marker.point?.uuid === this.movingPointUuid_)

      return m(
        `.card.border-success.position-absolute.px-2${isSelected ? '' : '.opacity-50'}`,
        {
          oncontextmenu: this.onContextMenu.bind(this, 'marker', { pointUuid: marker.point?.uuid }),
          style: {
            left: `${marker.x * scaleCoeff}px`,
            top: `${marker.y * scaleCoeff - 42}px`
          }
        },
        [
          m('.d-flex.align-items-center', [
            m('i.fas.fa-circle.text-success.mr-2'),
            m('', marker.point?.name)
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
    const mMarkers = this.mMarkers_

    return m('.card', { style: { right: 0, minWidth: '20vw', height: '75vh' } }, [
      m('.card-body.overflow-auto-y', [
        this.points_.map(point => m('.card.p-3.mb-3.flex-column', { key: `access-point-menu-item-${point.uuid}` }, [
          m('.h6', point.name),
          m('.d-flex.mx-2', [
            m('button.btn.btn-outline-dark.d-flex.align-items-center.p-0.px-2.mr-2', {
              type: 'button',
              disabled: !this.imageModel_.image_data || mMarkers.has(point.uuid),
              onclick: this.onMarkerAddNew.bind(this, point),
            }, m('i.fas.fa-map-marker-alt.font-size-24')),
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
          href: '/skd/access_control_plans',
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

    return (
      contextMenu.isShown && m(CustomDropdown, {
        id: 'access-control-plan-dropdown',
        triggerElemId: 'access-control-plan-dropdown',
        cssStyle: 'top: unset; position: fixed; min-width: 400px;',
        body: this.createContextMenuBody(contextMenu.displayType),
        on_close_cb: this.closeContextMenu.bind(this)
      })
    )
  }

  createContextMenuBody(type) {
    let options = []
    const contextMenu = this.contextMenu_
    const optStyle = '.list-group-item.list-group-item-action.list-group-item-light.py-0'

    switch (type) {
      case 'plan':
        options = [
          m(optStyle, { onclick: () => { this.dialog_.displayType = 'planDeleteWarning' } }, 'Удалить план')
        ]
        break

      case 'marker':
        options = [
          m(optStyle, { onclick: this.onMarkerDelete.bind(this, contextMenu.data.pointUuid) }, 'Удалить маркер'),
          m(optStyle, { onclick: this.onMarkerMove.bind(this, contextMenu.data.pointUuid) }, 'Переместить маркер')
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
        ]
      }),

      this.movingPointUuid_
      && m(Prompt, {
        body: [m('.h5.mb-0', 'Отметьте новое расположение точки прохода'), this.createMarkerCancelEventBtn()]
      })
    ]
  }

  componentView() {
    const img = this.imageModel_.image_data

    return m('.row', [
      this.createDialog(),
      this.createContextMenu(),

      m('.col-12', [
        this.createHeader(),

        m('.d-flex.justify-content-between', [
          this.isLoading_
            ? m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', m('.spinner-grow.text-secondary'))
            : m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', [
              !img && this.createUploader(),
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
