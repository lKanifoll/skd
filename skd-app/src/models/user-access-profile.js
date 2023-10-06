import { DateTime } from 'luxon'
import AccessProfiles from './access-profile'

class UserAccessProfile extends AccessProfiles {
  constructor(data) {
    super(data)
    if (!data || !data.from) {
      this.data_.from = DateTime.local().toMillis()
      this.data_.to = 'UNLIMITED'
    }
  }

  /** @type {number} */
  get from() { return +this.data_.from }

  /** @type {number | 'UNLIMITED'} */
  get to() { return this.data_.to }

  /** @type {number} */
  set from(value) { this.data_.from = value.toString() }

  /** @type {number | 'UNLIMITED'} */
  set to(value) { this.data_.to = value.toString() }
}

export default UserAccessProfile
