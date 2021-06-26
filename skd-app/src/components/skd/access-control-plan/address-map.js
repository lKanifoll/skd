import m from 'mithril'
import BasicComponent from '../../common/basic-component'
import AccessPointsFactory from '../../../models/access-point/access-points-factory'
import ExpandArrow from '../../common/graphic-elements/expand-arrow'
import AccessPointState from './access-point-state'

class AddressMap extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'address_map'
    this.componentPath_ = '/skd/access_control_plan'

    this.points_ = []
    this.mBuildings_ = new Map()
    this.noBuildingName_ = 'Вне здания'
    this.noFloorName_ = 'Без этажа'
  }

  oninit() {
    super.oninit()
    AccessPointsFactory.loadAll()
      .then(points => {
        this.points_ = points
        const mBuildings = this.mBuildings_

        this.points_.forEach(point => {
          const tags = point.tags
          if (!tags.length) { tags.push('') }
          tags.forEach(tag => {
            const [, floorName, buildingName] = tag.split(':')

            if (buildingName) {
              this.addPoint(mBuildings, buildingName, point, 'building')

              if (floorName) {
                this.addPoint(mBuildings.get(buildingName).mFloors, floorName, point)
              } else {
                this.addPoint(mBuildings.get(buildingName).mFloors, this.noFloorName_, point)
              }
            } else {
              this.addPoint(mBuildings, this.noBuildingName_, point, 'building')

              if (floorName) {
                this.addPoint(mBuildings.get(this.noBuildingName_).mFloors, floorName, point)
              } else {
                this.addPoint(mBuildings.get(this.noBuildingName_).mFloors, this.noFloorName_, point)
              }
            }
          })
        })
      })
      .catch(err => {
        this.onError(err)
      })
  }

  addPoint(mAreas, areaName, point, type) {
    const area = mAreas.get(areaName)

    if (!area) {
      const data = {}
      const areaState = new AccessPointState()

      areaState[point.state].push(point.uuid)

      data.state = areaState
      data.accessPoints = [point.uuid]
      if (type === 'building') {
        data.mFloors = new Map()
        data.isOpen = false
      } else {
        data.tags = point.tags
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
    const [buildingName, building] = buildingArr
    const id = `building-${buildingName}`
    const isExpanded = false
    const colorName = AccessPointState.getColorName(building.state.names[0])

    return m(`#logAccordion${id}.card.border-${colorName}.mb-4`, [
      // header
      m(
        `#headingOne${id}.row.card-body.form-inline.align-items-center.mr-2[data-toggle=collapse][data-target=#collapseLogAccordion${id}][aria-expanded=${isExpanded}][aria-controls=collapseLogAccordion${id}]`,
        {
          onclick: e => this.handleBuildingClick(e, building),
          style: { cursor: 'pointer' },
        },
        [
          m('.d-flex.align-items-center.col-md-3.col-sm-auto', [
            m(`.text-${colorName}.mr-2.mb-2`, m(ExpandArrow, { isExpanded })),
            m('.h4.text-break', buildingName)
          ]),
          this.createAccessPointStateBar(building.state)
        ]
      ),

      // body
      m(
        `#collapseLogAccordion${id}.collapse.card-body.pt-0${building.isOpen ? '.show' : ''}[aria-labelledby=headingOne][data-parent=#logAccordion${id}]`,
        Array.from(building.mFloors).map(floorArr => this.createFloor(floorArr))
      ),
    ])
  }

  createFloor(floorArr) {
    const [floorName, floor] = floorArr
    const colorName = AccessPointState.getColorName(floor.state.names[0])
    const tag = floor.tags[0] || 'noBuildingNoFloor'

    return m(`.card.flex-row.align-items-center.border-${colorName}.p-3.mb-3#${tag}`, {
      style: { cursor: 'pointer' },
      onmouseenter: () => { document.getElementById(tag).classList.add('bg-light') },
      onmouseleave: () => { document.getElementById(tag).classList.remove('bg-light') },
      // onclick: () => { m.route.set(`${this.componentPath_}/111`) }
      onclick: () => { m.route.set(`${this.componentPath_}/${tag}`) }
    }, [
      m('.col-md-2.col-sm-auto.align-items-center', [
        m('.h5', [
          floorName === this.noFloorName_ ? this.noFloorName_ : `Этаж ${floorName}`
        ])
      ]),
      this.createAccessPointStateBar(floor.state)
    ])
  }

  createAccessPointStateBar(areaState) {
    return m('.col.d-flex.align-items-center.flex-wrap', [
      areaState.names.map((stateName, i) => m('.mb-2.mr-3', [
        m(
          `.badge.font-size-13.py-2${i === 0 ? AccessPointState.getStyleClass(stateName) : '.badge-secondary'}`,
          m('.d-flex', [
            m('i.fas.fa-circle.mr-2'),
            m('', `${AccessPointState.getRuName(stateName)} ${areaState[stateName].length}`)
          ])
        )
      ]))
    ])
  }

  componentView() {
    return m('.row', [
      m('.col-11', [
        Array.from(this.mBuildings_).map((arr) => this.createBuilding(arr))
      ])
    ])
  }
}

export default AddressMap
