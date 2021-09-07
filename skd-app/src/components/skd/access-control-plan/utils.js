import AccessPointState from './access-point-state'

const NO_BUILDING_NAME = 'Вне здания'
const NO_FLOOR_NAME = 'Без этажа'

class AccessControlPlanUtils {
  static getBuildingMap(points, options) {
    const mBuildings = new Map()
    let noBuildingName = NO_BUILDING_NAME
    let noFloorName = NO_FLOOR_NAME

    if (options) {
      if (options.noBuildingName) { noBuildingName = options.noBuildingName }
      if (options.noFloorName) { noFloorName = options.noFloorName }
    }

    points.forEach(point => {
      const tags = point.tags
      if (!tags.length) { tags.push('') }
      tags.forEach(tag => {
        const [, floorNum, buildingName] = tag.split(':')

        if (buildingName) {
          this.addPoint(mBuildings, buildingName, point, 'building')

          if (floorNum) {
            this.addPoint(mBuildings.get(buildingName).mFloors, `Этаж ${floorNum}`, point)
          } else {
            this.addPoint(mBuildings.get(buildingName).mFloors, noFloorName, point)
          }
        } else {
          this.addPoint(mBuildings, noBuildingName, point, 'building')

          if (floorNum) {
            this.addPoint(mBuildings.get(noBuildingName).mFloors, `Этаж ${floorNum}`, point)
          } else {
            this.addPoint(mBuildings.get(noBuildingName).mFloors, noFloorName, point)
          }
        }
      })
    })

    return mBuildings
  }

  static addPoint(mAreas, areaName, point, type) {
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

  static getNoBuildingName() {
    return NO_BUILDING_NAME
  }

  static getNoFloorName() {
    return NO_FLOOR_NAME
  }
}

export default AccessControlPlanUtils
