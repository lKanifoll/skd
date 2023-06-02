import StaffModel from '../../models/staff'
import StaffPropertyModel from '../../models/staff-property'
import MassEditor from '../mass-editor'

export default class StaffMassEditor extends MassEditor {
  constructor() {
    super(StaffModel, StaffPropertyModel)
  }
}
