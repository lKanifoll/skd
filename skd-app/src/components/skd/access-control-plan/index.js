import m from 'mithril'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import ExpandArrow from '../../common/graphic-elements/expand-arrow'

class AccessControlPlan extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'access_control_plan'
    this.componentPath_ = '/skd/access_control_plan'

    this.points_ = []
    this.mBuildings_ = new Map()
    this.stateNames_ = ['NORMAL', 'BLOCKED', 'BLOCKED_SIDE_A', 'BLOCKED_SIDE_B', 'UNBLOCKED', 'GUARDED']
    this.noBuildingName_ = 'Вне здания'
  }

  oninit() {
    super.oninit()
    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points
        const mBuildings = this.mBuildings_

        points.forEach(point => {
          point.tags.forEach(tag => {
            const [, floorName, buildingName] = tag.split(':')

            if (buildingName) {
              this.addPoint(mBuildings, buildingName, point, 'building')

              if (floorName) {
                this.addPoint(mBuildings.get(buildingName).mFloors, floorName, point)
              }
            } else {
              this.addPoint(mBuildings, this.noBuildingName_, point, 'building')

              if (floorName) {
                this.addPoint(mBuildings.get(this.noBuildingName_).mFloors, floorName, point)
              }
            }
          })
        })
      })
      .catch(err => {
        this.onError(err)
      })
  }

  oncreate() {
    super.oncreate()
    // console.log(this)
  }

  addPoint(mAreas, areaName, point, type) {
    const area = mAreas.get(areaName)

    if (!area) {
      const data = {}
      const areaState = {}

      this.stateNames_.forEach(name => { areaState[name] = [] })
      areaState[point.state].push(point.uuid)

      data.state = areaState
      data.accessPoints = [point.uuid]
      if (type === 'building') {
        data.mFloors = new Map()
        data.isOpen = false
      }

      mAreas.set(areaName, data)
    } else {
      area.state[point.state].push(point.uuid)
      area.accessPoints.push(point.uuid)
    }
  }

  handleBuildingClick(e, building) {
    ExpandArrow.handleExpand(e)
    building.isOpen = !building.isOpen
  }

  createBuilding(buildingArr) {
    const [key, building] = buildingArr
    const id = `building-${key}`
    const isExpanded = false
    // console.log(building)

    return m(`#logAccordion${id}.card.mt-2`, [
      // header
      m(
        `#headingOne${id}.card-body.form-inline[data-toggle=collapse][data-target=#collapseLogAccordion${id}][aria-expanded=${isExpanded}][aria-controls=collapseLogAccordion${id}]`,
        {
          onclick: e => this.handleBuildingClick(e, building),
          style: { cursor: 'pointer' },
        },
        [
          m(ExpandArrow, { isExpanded }),
          key,
        ]
      ),

      // body
      m(
        `#collapseLogAccordion${id}.collapse.card-body${building.isOpen ? '.show' : ''}[aria-labelledby=headingOne][data-parent=#logAccordion${id}]`,
        Array.from(building.mFloors).map(([floorName, floor]) => m(
          '.card.p-2.mb-2.flex-row', [
            m('.mr-2', floorName),
            Object.keys(floor.state).filter(stateName => floor.state[stateName].length > 0).map(stateName => m('.badge.badge-secondary.mr-1', stateName))
          ]
        ))
      ),
    ])
  }

  componentView() {
    // this.mBuildings_.forEach(elem => { console.log(elem) })

    return m('.row', [
      m('.col-11', [
        Array.from(this.mBuildings_).map((arr) => this.createBuilding(arr))
      ])
    ])
  }
}

export default AccessControlPlan
