/**
 * @module handlers/events-handler
 * @see EventsHandler
 */

/**
 * @class EventsHandler represents SKD events handler interface
 * @alias EventsHandler
 */
class EventsHandler {

  /** @type {string} */
  get TYPE() { return '' }

  /**
   * Record event to data base
   * @param  {object}  event                   - event data
   * @param  {boolean} [replaceExisting=false] - replace event with the same UUID
   * @param  {boolean} [skipReplication=false] - event got from replication flag
   * @return {Promise}                         empty promise
   */
  async recordEvent(event, replaceExisting = false, skipReplication = false) {}

  /**
   * Handle new event
   * @param  {object}  event - event data
   * @return {Promise}       empty promise
   */
  async handleEvent(event) {}
}

module.exports = EventsHandler
