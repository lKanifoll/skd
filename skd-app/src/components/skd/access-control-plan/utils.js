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
      if (!tags.length) { tags.push('') }
      tags.forEach(tag => {
        const [, floorNum, buildingName] = tag.split(':')

        if (buildingName) {
          this.addPoint(mBuildings, buildingName, point, 'building', filterFunc)

          if (floorNum) {
            this.addPoint(mBuildings.get(buildingName).mFloors, `Этаж ${floorNum}`, point, 'floor', filterFunc)
          } else {
            this.addPoint(mBuildings.get(buildingName).mFloors, noFloorName, point, 'floor', filterFunc)
          }
        } else {
          this.addPoint(mBuildings, noBuildingName, point, 'building', filterFunc)

          if (floorNum) {
            this.addPoint(mBuildings.get(noBuildingName).mFloors, `Этаж ${floorNum}`, point, 'floor', filterFunc)
          } else {
            this.addPoint(mBuildings.get(noBuildingName).mFloors, noFloorName, point, 'floor', filterFunc)
          }
        }
        if (pointsIterationCb) { pointsIterationCb(point, tag, mBuildings) }
      })

      if (pointsTagIterationCb) { pointsTagIterationCb(point, mBuildings) }
    })

    return mBuildings
  }

  static addPoint(mAreas, areaName, point, type, filterFunc) {
    const area = mAreas.get(areaName)
    const shouldFilter = typeof filterFunc === 'function'
    let isSuitable

    if (shouldFilter) { isSuitable = filterFunc(point) }

    if (!area) {
      const data = {}
      const areaState = new AccessPointState()
      data.state = areaState

      if (shouldFilter) {
        if (isSuitable) {
          areaState[point.state].push(point.uuid)
          data.accessPoints = [point.uuid]
        } else {
          data.accessPoints = []
        }
      } else {
        areaState[point.state].push(point.uuid)
        data.accessPoints = [point.uuid]
      }

      if (type === 'building') {
        data.mFloors = new Map()
        data.isOpen = false
      } else {
        data.tags = point.tags
      }

      mAreas.set(areaName, data)
    } else if (!shouldFilter || (shouldFilter && isSuitable)) {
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
