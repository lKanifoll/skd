import SkdUserProps from './skd-user-props'
import StaffPropertyModel from '../../models/staff-property'

export default class SkdStaffProps extends SkdUserProps {
  constructor() {
    super(StaffPropertyModel)
  }
}
