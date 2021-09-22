import AddressMap from '../skd/access-control-plan/address-map'

class AddressMapViewer extends AddressMap {
  constructor() {
    super()
    this.componentName_ = 'address_map_viewer'
    this.componentPath_ = '/access_control_plan_viewer'
  }
}

export default AddressMapViewer
