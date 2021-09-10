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
    this.img_ = ''
    this.imageModel_ = {}
    this.naturalSizes_ = {
      width: 0,
      height: 0
    }
    /**  key: AccessPoint.uuid, value: Marker */
    this.mMarkers_ = {}
    this.scaleCoeff_ = 1
    this.setMarkerMode_ = false
    this.setZonesMode_ = false
    this.contextMenu_ = {
      displayType: '',
      data: {},
      isShown: false
    }

    this.handleResize_ = () => { this.onResize() }
  }

  oninit() {
    super.oninit()

    AccessControlPlanModel.load(this.planUuid_)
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

    PlanImageModel.load(this.planUuid_)
      .then(imageModel => {
        console.log(imageModel)
      })
  }

  oncreate() {
    super.oncreate()
    window.addEventListener('resize', this.handleResize_)
  }

  onremove() {
    super.onremove()
    window.removeEventListener('resize', this.handleResize_)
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

  onCloseContextMenu() {
    const contextMenu = this.contextMenu_

    contextMenu.displayType = ''
    contextMenu.isShown = false
    contextMenu.data = {}
  }

  onMarkerDelete() {
    const planModel = this.planModel_
    const contextMenu = this.contextMenu_

    planModel.deleteMarker(contextMenu.data.pointUuid)
    this.onCloseContextMenu()
    this.setCanvasPlan()
    planModel.save()
  }

  onResize() {
    if (this.img_) {
      this.setCanvasPlan()
    }
  }

  onLoadImgFromFile(files) {
    if (files.length) {
      const reader = new FileReader()

      reader.onload = () => {
        this.img_ = reader.result
        this.setCanvasPlan(reader.result)
        m.redraw()
      }

      reader.onerror = (err) => {
        notification.addError({
          header: `Ошибка ${err.status} загрузки изображения`,
          body: `${err.message}`
        })
      }

      reader.readAsDataURL(files[0])
    }
  }

  initSetMarkerMode(point) {
    const canvas = document.getElementById('access-control-plan-canvas')
    this.setMarkerMode_ = true
    canvas.addEventListener('click', this.setNewMarker.bind(this, point), { once: true })
  }

  setNewMarker(point, clickEvent) {
    const planModel = this.planModel_
    const marker = planModel.addMarker({ pointUuid: point.uuid })
    const canvas = document.getElementById('access-control-plan-canvas')
    const rect = canvas.getBoundingClientRect()
    const scaleCoeff = this.scaleCoeff_

    const mouseXPos = (clickEvent.x - rect.left)
    const mouseYPos = (clickEvent.y - rect.top)
    marker.x = mouseXPos / scaleCoeff
    marker.y = (mouseYPos - (marker.diameter / 2)) / scaleCoeff

    planModel.save()
    this.drawMarker(canvas, marker)

    marker.point = point
    this.setMarkerMode_ = false
    m.redraw()
  }

  drawMarker(canvas, marker) {
    const ctx = canvas.getContext('2d')
    const scaleCoeff = this.scaleCoeff_

    ctx.beginPath()
    ctx.arc(marker.x * scaleCoeff, marker.y * scaleCoeff, marker.diameter / 2, 0, 2 * Math.PI)
    ctx.stroke()
  }

  setCanvasPlan() {
    const canvas = document.getElementById('access-control-plan-canvas')
    const naturalSizes = this.naturalSizes_

    if (canvas) {
      const img = new Image()

      img.onload = () => {
        naturalSizes.width = img.naturalWidth
        naturalSizes.height = img.naturalHeight
        this.drawCanvasBackground(canvas, img)
        Array.from(this.mMarkers_).forEach(([, marker]) => { this.drawMarker(canvas, marker) })
        m.redraw()
      }

      img.onerror = (err) => {
        notification.addError({
          header: `Ошибка ${err.status} загрузки изображения`,
          body: `${err.message}`
        })
      }

      img.src = this.img_
    }
  }

  drawCanvasBackground(canvas, img) {
    const rect = canvas.parentNode.getBoundingClientRect()
    const naturalSizes = this.naturalSizes_
    const scaleCoeff = rect.width / naturalSizes.width
    this.scaleCoeff_ = scaleCoeff
    const ctx = canvas.getContext('2d')

    canvas.width = rect.width
    canvas.height = rect.height

    ctx.drawImage(img, 0, 0, naturalSizes.width * scaleCoeff, naturalSizes.height * scaleCoeff)
  }

  createPlan() {
    return m('canvas.w-100.h-100#access-control-plan-canvas', { oncontextmenu: this.onContextMenu.bind(this, 'plan') })
  }

  createMarkerCards() {
    const mMarkers = this.mMarkers_
    const scaleCoeff = this.scaleCoeff_

    return Array.from(mMarkers).map(([, marker]) => m(
      '.card.border-success.position-absolute.px-2',
      {
        oncontextmenu: this.onContextMenu.bind(this, 'marker', { pointUuid: marker.point.uuid }),
        style: {
          left: `${marker.x * scaleCoeff}px`,
          top: `${marker.y * scaleCoeff - 42}px`
        }
      },
      [
        m('.d-flex.align-items-center', [
          m('i.fas.fa-circle.text-success.mr-2'),
          m('', marker.point.name)
        ])
      ]
    ))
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
              disabled: !this.img_ || mMarkers.has(point.uuid),
              onclick: this.initSetMarkerMode.bind(this, point),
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
        on_close_cb: this.onCloseContextMenu.bind(this)
      })
    )
  }

  createContextMenuBody(type) {
    let options = []
    const optStyle = '.list-group-item.list-group-item-action.list-group-item-light.py-0'

    switch (type) {
      case 'plan':
        options = [
          m(optStyle, { onclick: this.onCloseContextMenu.bind(this) }, 'Удалить')
        ]
        break

      case 'marker':
        options = [
          m(optStyle, { onclick: this.onMarkerDelete.bind(this) }, 'Удалить')
        ]
        break

      default:
        options = []
    }

    return m('.list-group', options)
  }

  componentView() {
    const img = this.img_

    return m('.row', [
      this.createContextMenu(),

      m('.col-12', [
        this.createHeader(),

        m('.d-flex.justify-content-between', [
          m('.position-relative.d-flex.align-items-center.justify-content-center.flex-grow-1', [
            !img && this.createUploader(),
            m('.position-relative.w-100.h-100', { style: img ? '' : 'display: none;' }, [
              this.createPlan(),
              img && this.createMarkerCards()
            ]),
            (this.setMarkerMode_ || this.setZonesMode_)
              && m(Prompt, {
                text: (this.setMarkerMode_ && 'Отметьте расположение точки прохода')
                  || (this.setZonesMode_ && 'Выделите охранную зону кликами')
              })
          ]),
          this.createMenu()
        ])
      ])
    ])
  }
}

export default AccessControlPlan
