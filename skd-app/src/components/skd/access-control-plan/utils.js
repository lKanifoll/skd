import AccessPointState from './access-point-state'

const NO_BUILDING_NAME = 'Вне здания'
const NO_FLOOR_NAME = 'Без этажа'

class AccessControlPlanUtils {
  static getBuildingMap(points, options) {
    const mBuildings = new Map()
    let filterFunc = null
    let pointsIterationCb = null
    let pointsTagIterationCb = null
    let noBuildingName = NO_BUILDING_NAME
    let noFloorName = NO_FLOOR_NAME

    if (options) {
      if (options.noBuildingName) { noBuildingName = options.noBuildingName }
      if (options.noFloorName) { noFloorName = options.noFloorName }
      if (options.filterFunc) { filterFunc = options.filterFunc }
      if (options.pointsIterationCb) { pointsIterationCb = options.pointsIterationCb }
      if (options.pointsTagIterationCb) { pointsTagIterationCb = options.pointsTagIterationCb }
    }

    points.forEach(point => {
      const tags = point.tags
      if (!tags.length) { tags.push('::') }
      tags.forEach(tag => {
        const [, floorNum, buildingName] = tag.split(':')

        if (buildingName) {
          this.addPoint(mBuildings, buildingName, point, tag, 'building', filterFunc)

          if (floorNum) {
            this.addPoint(mBuildings.get(buildingName).mFloors, `Этаж ${floorNum}`, point, tag, 'floor', filterFunc)
          } else {
            this.addPoint(mBuildings.get(buildingName).mFloors, noFloorName, point, tag, 'floor', filterFunc)
          }
        } else {
          this.addPoint(mBuildings, noBuildingName, point, tag, 'building', filterFunc)

          if (floorNum) {
            this.addPoint(mBuildings.get(noBuildingName).mFloors, `Этаж ${floorNum}`, point, tag, 'floor', filterFunc)
          } else {
            this.addPoint(mBuildings.get(noBuildingName).mFloors, noFloorName, point, tag, 'floor', filterFunc)
          }
        }
        if (pointsIterationCb) { pointsIterationCb(point, tag, mBuildings) }
      })

      if (pointsTagIterationCb) { pointsTagIterationCb(point, mBuildings) }
    })

    return mBuildings
  }

  static addPoint(mAreas, areaName, point, tag, type, filterFunc) {
    const area = mAreas.get(areaName)
    const shouldFilter = typeof filterFunc === 'function'

    if (!area) {
      const data = {}
      const areaState = new AccessPointState()
      data.state = areaState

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

      if (shouldFilter) {
        if (filterFunc(point, data, tag)) {
          areaState[point.state].push(point.uuid)
          data.accessPoints = [point.uuid]
        } else {
          data.accessPoints = []
        }
      } else {
        areaState[point.state].push(point.uuid)
        data.accessPoints = [point.uuid]
      }
    } else if (!shouldFilter || (shouldFilter && filterFunc(point, area, tag))) {
      area.state[point.state].push(point.uuid)
      area.accessPoints.push(point.uuid)
    }
  }

  static getNoBuildingName() {
    return NO_BUILDING_NAME
  }

  static getNoFloorName() {
    return NO_FLOOR_NAME
  }
}

export default AccessControlPlanUtils
