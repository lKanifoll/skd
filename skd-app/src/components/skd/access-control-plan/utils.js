import AccessPointState from './access-point-state'

const NO_BUILDING_NAME = 'Вне здания'
const NO_FLOOR_NAME = 'Без этажа'

class AccessControlPlanUtils {
  static getNoBuildingName() {
    return NO_BUILDING_NAME
  }

  static getNoFloorName() {
    return NO_FLOOR_NAME
  }

  static isPointBelongsToPlan(pointTags, planModel) {
    return pointTags.some(tag => {
      const noBName = this.getNoBuildingName()
      const noFName = this.getNoFloorName()
      const [floorName, buildingName] = this.getNamesFromTag(tag)

      return (
        (buildingName === planModel.building || buildingName === noBName)
        && (floorName === planModel.floor || floorName === noFName)
      )
    })
  }

  static getNamesFromTag(tag) {
    const [, floorNum, tagBuildingName] = tag.split(':')
    const noBName = this.getNoBuildingName()
    const noFName = this.getNoFloorName()
    const buildingName = !tagBuildingName ? noBName : tagBuildingName
    const floorName = !floorNum ? noFName : `Этаж ${floorNum}`

    return [floorName, buildingName]
  }

  static getBuildingMap(points, options) {
    const mBuildings = new Map()
    let pointsIterationCb = null
    let pointsTagIterationCb = null
    let noBuildingName = NO_BUILDING_NAME
    let noFloorName = NO_FLOOR_NAME
    let addIncompleteAreas = false

    if (options) {
      if (options.noBuildingName) { noBuildingName = options.noBuildingName }
      if (options.noFloorName) { noFloorName = options.noFloorName }
      if (options.pointsIterationCb) { pointsIterationCb = options.pointsIterationCb }
      if (options.pointsTagIterationCb) { pointsTagIterationCb = options.pointsTagIterationCb }
      if (typeof options.addIncompleteAreas === 'boolean') { addIncompleteAreas = options.addIncompleteAreas }
    }

    points.forEach(point => {
      const tags = point.tags

      if (!tags.length) { tags.push('::') }
      tags.forEach(tag => {
        const [, floorNum, buildingName] = tag.split(':')

        if (buildingName) {
          this.addArea(mBuildings, buildingName, point, tag, 'building')

          if (floorNum) {
            this.addArea(mBuildings.get(buildingName).mFloors, `Этаж ${floorNum}`, point, tag, 'floor')
          } else if (addIncompleteAreas) {
            this.addArea(mBuildings.get(buildingName).mFloors, noFloorName, point, tag, 'floor')
          }
        } else if (addIncompleteAreas) {
          this.addArea(mBuildings, noBuildingName, point, tag, 'building')

          if (floorNum) {
            this.addArea(mBuildings.get(noBuildingName).mFloors, `Этаж ${floorNum}`, point, tag, 'floor')
          } else {
            this.addArea(mBuildings.get(noBuildingName).mFloors, noFloorName, point, tag, 'floor')
          }
        }
        if (pointsTagIterationCb) { pointsTagIterationCb(point, mBuildings, tag) }
      })

      if (pointsIterationCb) { pointsIterationCb(point, mBuildings) }
    })

    return mBuildings
  }

  static addArea(mAreas, areaName, point, tag, type) {
    const area = mAreas.get(areaName)
    // point = point.point

    if (!area) {
      const data = {}
      const areaState = new AccessPointState()
      data.state = areaState
      data.accessPoints = new Set()

      if (type === 'building') {
        data.mFloors = new Map()
        data.isOpen = false
        if (data.tags) {
          data.tags.push(tag)
        } else {
          data.tags = [tag]
        }
      } else {
        data.tag = tag
      }

      mAreas.set(areaName, data)
    }
  }

  static addMarkersState(mBuildings, planModel, mPoints) {
    const building = mBuildings.get(planModel.building)
    const floor = building.mFloors.get(planModel.floor)

    planModel.mMarkers.forEach(marker => {
      const point = mPoints.get(marker.pointUuid)

      this.addPointState(building, point)
      this.addPoint(building, point)
      this.addPointState(floor, point)
      this.addPoint(floor, point)
    })
  }

  static addPointState(area, point) {
    area?.state[point.state].add(point.uuid)
  }

  static addPoint(area, point) {
    area?.accessPoints.add(point.uuid)
  }
}

export default AccessControlPlanUtils
