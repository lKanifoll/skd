import m from 'mithril'
import Navigation from '../../components/navigation'
import AddressMapViewer from '../../components/access-control-plan-viewer/address-map-viewer'

export default {
  view: () => m('address_map_viewer_view', [
    m(Navigation, { path: 'access_control_plan_viewer' }),
    m('br'),
    m('.container-fluid.col-11', m(AddressMapViewer))
  ])
}
