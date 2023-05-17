import SkdUserProps from './skd-user-pops'
import StaffPropertyModel from '../../models/staff-property'

export default class SkdStaffProps extends SkdUserProps {
  constructor() {
    super(StaffPropertyModel)
  }
}
