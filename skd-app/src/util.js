export default class Util {
  static setBorder(elementId, type) {
    const e = document.getElementById(elementId)
    if (e) {
      e.classList.add('border', `border-${type}`)
    }
  }

  static removeBorder(elementId, type) {
    const e = document.getElementById(elementId)
    if (e) {
      e.classList.remove('border', `border-${type}`)
    }
  }

  static validateInt(value, elementId) {
    if (isNaN(parseInt(value))) {
      this.setBorder(elementId, 'danger')
      return false
    }

    this.removeBorder(elementId, 'danger')
    return true
  }
}
