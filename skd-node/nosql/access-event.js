const path = require('path')
const EventModel = require(path.join(__dirname, './event.js'))

class AccessEventModel extends EventModel
{
  static get TYPE() { return 'access' }

  constructor(params) {
    super(params)
  }
}

module.exports = AccessEventModel
