import m from 'mithril'
import { DateTime } from 'luxon'
import JSZip from 'jszip'
import StaffPropertiesModel from '../../models/staff-property'
import AccessProfileModel from '../../models/access-profile'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffModel from '../../models/staff'
import ImageModel from '../../models/image'
import Status from '../status'
import SelectInput from '../common/controls/select-input'
import Util from '../../utils/util'

export default class StaffExport {
  constructor() {
    this.props_ = []
    this.profiles_ = []
    this.points_ = []
    this.status_ = new Status()
    this.usedProps_ = []
    this.format_ = 'JSON'
    this.delimeter_ = ';'
    this.writeHeader_ = true

    this.exporting_ = false
    this.progress_ = 0

    this.exportList_ = null
    this.exportSearch_ = null
    this.exportCount_ = 0

    this.areImagesOnExport_ = false
    this.imageNameFormat_ = {
      prefix: '',
      name: 'surname,name,second_name'
    }
    this.imageNames = []
    this.zip_ = new JSZip()
    // TODO хоспаде, да переделай на статический метод
    this.util_ = new Util()
  }

  oncreate() {
    m.mount(document.getElementById('staff_export_status'), this.status_)

    this.exportList_ = m.route.param('staff_list') || null
    if (!this.exportList_) {
      this.exportSearch_ = m.route.param('search') || null
    } else {
      this.exportCount_ = this.exportList_.length
    }

    StaffPropertiesModel.loadAll()
      .then(props => {
        this.props_ = props
        m.redraw()
        return AccessProfileModel.loadAll()
      })
      .then(profiles => {
        this.profiles_ = profiles
        m.redraw()
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.points_ = points
        m.redraw()
        return this.countStaff()
      })
      .then(() => m.redraw())
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/staff/export' }); return }
        this.status_.eror = `Не удалось загрузить данные: ${err.message}`
        m.redraw()
      })
  }

  async countStaff() {
    if (this.exportList_) {
      this.exportCount_ = this.exportList_.length
    } else if (this.exportSearch_) {
      const search = await StaffModel.search(this.exportSearch_)
      this.exportCount_ = search.count
    } else {
      this.exportCount_ = await StaffModel.count()
    }

    return this.exportCount_
  }

  async countStaffPages() {
    return Math.ceil(await this.countStaff() / StaffModel.PAGE_SIZE)
  }

  async loadPage(page) {
    let staff = []
    if (this.exportList_) {
      if (page > 1) { return [] }

      for (const uuid of this.exportList_) {
        staff.push(await StaffModel.load(uuid))
      }
    } else if (this.exportSearch_) {
      if (page > 1 && this.exportSearch_.cursor === 0) { return [] }
      const search = await StaffModel.search(this.exportSearch_)
      this.exportSearch_.cursor = search.cursor
      staff = search.staff
    } else {
      staff = await StaffModel.loadPage(page)
    }

    staff.forEach(employee => {
      let found = this.profiles_.find(profile => profile.uuid === employee.access_profile)
      employee.access_profile = found ? found.name : ''
      found = this.points_.find(point => point.uuid === employee.access_point)
      employee.access_point = found ? found.name : ''
    })

    return staff
  }

  async generateJSON() {
    let page = 0
    const staff = []
    let next = []
    this.progress_ = 1
    const pages = await this.countStaffPages()
    do {
      next = await this.loadPage(++page)

      staff.push(...await Promise.all(next.map(async employee => {
        const employeeData = employee.json()
        // Если экспорт с фото добавляем дополнительное поле
        if (this.areImagesOnExport_) {
          await this.generateImage(employee)
          let fileName = this.imageNameFormat_.name.split(',').map(key => employee.getProperty(key)).join('_')
          if (this.imageNameFormat_.prefix) fileName = `${employee.getProperty(this.imageNameFormat_.prefix)}_${fileName}`
          employeeData.image_file = `${fileName}.jpg`
        }
        return employeeData
      })))

      this.progress_ = Math.ceil((page * 100) / pages) - 1 || 1
      m.redraw()
    } while (next.length)

    return JSON.stringify(staff)
  }

  genHeader() {
    const header = ['uuid', 'access_profile', 'access_point']
    this.props_.forEach(prop => header.push(prop.name))
    // Если экспорт с фото добавляем дополнительное поле
    if (this.areImagesOnExport_) header.push('image_file')
    header.push('cards')
    return header
  }

  async generateCSV() {
    const rows = ['\uFEFF']
    const header = this.genHeader()

    if (this.writeHeader_) {
      rows.push(`${header.join(this.delimeter_)}\n`)
    }

    this.progress_ = 1
    let page = 0
    let next = []
    const pages = await this.countStaffPages()
    do {
      next = await this.loadPage(++page)

      rows.push(...await Promise.all(next.map(async employee => {
        let ret = employee.getProperty(header[0])
        if (this.areImagesOnExport_) {
          await this.generateImage(employee)
        }
        for (let i = 1; i < header.length - 1; ++i) {
          let value = employee.getProperty(header[i])
          if (value === undefined) {
            value = ''
          } else {
            value = value.toString().replace('"', '""')
            if (value.indexOf(';') !== -1) { value = `"${value}"` }
          }
          // Если экспорт с фото добавляем имя файла
          if (header[i] === 'image_file') {
            let fileName = this.imageNameFormat_.name.split(',').map(key => employee.getProperty(key)).join('_')
            if (this.imageNameFormat_.prefix) fileName = `${employee.getProperty(this.imageNameFormat_.prefix)}_${fileName}`
            value = `${fileName}.jpg`
          }
          ret += `${this.delimeter_}${value}`
        }
        ret += `${this.delimeter_}"${employee.cards.join(', ')}"`
        return `${ret}\n`
      })))

      this.progress_ = Math.ceil((page * 100) / pages) - 1 || 1
      m.redraw()
    } while (next.length)
    return rows
  }

  async generateImage(employee) {
    return ImageModel.load(employee.getProperty('uuid'))
      .then(img => {
        if (img) {
          const imgData = img.image_data.substr(23)
          const nameFormat = this.imageNameFormat_
          let count = 0

          let fileName = nameFormat.name.split(',').map(key => employee.getProperty(key)).join('_')
          if (nameFormat.prefix) fileName = `${employee.getProperty(nameFormat.prefix)}_${fileName}`

          if (this.imageNames.some(item => {
            if (fileName === item.name) {
              count = ++item.count
              return true
            }
            return false
          })) {
            fileName = `${fileName}(${count})`
          }

          this.imageNames.push({ name: fileName, count: 0 })
          this.zip_.file(`${fileName}.jpg`, imgData, { base64: true })
        }
      })
      .catch(err => {
        if (err.status === 404) return
        throw err
      })
  }

  async onExport() {
    this.exporting_ = true
    try {
      let file
      if (this.format_ === 'JSON') {
        file = new Blob([await this.generateJSON()])
      } else {
        const rows = await this.generateCSV()
        file = new Blob(rows, { endings: 'native', type: 'binary' })
      }

      const fileName = `staff_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}`
      const ext = this.format_ === 'JSON' ? '.json' : '.csv'
      this.util_.triggerDownloadFile(file, fileName + ext)

      if (this.areImagesOnExport_) {
        const zipImages = await this.zip_.generateAsync({ type: 'blob' })
        this.util_.triggerDownloadFile(zipImages, 'images.zip')
        // clear jszip files
        this.zip_ = new JSZip()
        this.imageNames = []
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff/export' }); return }
      this.status_.error = `Ошибка во время экспорта: ${err.message}`
    }

    this.exporting_ = false
  }

  createImageSettings() {
    return m('', [
      // Select name format
      m('.d-flex.flex-row.ml-2', {}, [
        m('.custom-control.custom-checkbox.d-flex.align-items-center', [
          m('input.custom-control-input', {
            type: 'checkbox',
            checked: this.areImagesOnExport_,
            disabled: this.exporting_
          }),
          m('label.custom-control-label', {
            onclick: () => { this.areImagesOnExport_ = !this.areImagesOnExport_ },
            disabled: this.exporting_
          }, 'Экспортировать фотографии')
        ]),
        this.areImagesOnExport_
          ? [
            m('.ml-2', m(SelectInput, {
              options: [
                { value: 'surname,name,second_name', name: 'Имя фотографий: Ф_И_О' },
                { value: 'surname,name,second_name,uuid', name: 'Имя фотографий: Ф_И_О_uuid' }
              ],
              model: this.imageNameFormat_,
              model_prop: 'name',
              disabled: this.exporting_
            })),
            m('.ml-2', m(SelectInput, {
              options: [
                {
                  value: '',
                  name: 'Префикс к имени фото: (без префикса)'
                },
                ...this.props_.map(prop => {
                  if (prop.type === 'directory_entry') {
                    return {
                      value: prop.name,
                      name: `Префикс к имени фото: ${prop.display_name}`
                    }
                  }
                  return null
                }).filter(opt => !!opt)
              ],
              model: this.imageNameFormat_,
              model_prop: 'prefix',
              disabled: this.exporting_

            })),
          ]
          : null,
      ]),
    ])
  }

  view() {
    return m('staff_export', [
      m('#staff_export_status'),

      m('nav.navbar.navbar-light.bg-light.mb-2', [
        m('form.form-inline.my-2', {
          onsubmit: event => { event.preventDefault(); this.onExport() },
        }, [
          m('select.custom-select', {
            value: this.format_,
            oninput: m.withAttr('value', value => { this.format_ = value }),
            disabled: this.exporting_
          }, [
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV')
          ]),

          this.format_ === 'CSV'
            ? [
              // Choose delimiter
              m('select.custom-select.mx-2', {
                value: this.delimeter_,
                oninput: m.withAttr('value', value => { this.delimeter_ = value })
              }, [
                m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
                m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
                m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция')
              ]),

              // Write header?
              m('.custom-control.custom-checkbox', [
                m('input.custom-control-input', {
                  type: 'checkbox',
                  checked: this.writeHeader_,
                  disabled: this.exporting_
                }),
                m('label.custom-control-label', {
                  onclick: () => { this.writeHeader_ = !this.writeHeader_ },
                  disabled: this.exporting_
                }, 'Записывать заголовок')
              ])
            ]
            : null,

          this.createImageSettings(),

          m('button.btn.btn-outline-dark.ml-2', { type: 'submit', disabled: this.exporting_ }, m('i.fa.fa-download')),

          // m('button.btn.btn-outline-dark.ml-2', { type: 'button', disabled: this.exporting_, onclick: () => this.onPhotoExport() }, 'Экспорт фото'),
        ]) // form
      ]),

      // Progress bar
      this.progress_
        ? m('.progress', [
          m('.progress-bar.progress-bar-striped', {
            role: 'progressbar',
            style: `width: ${this.progress_}%`,
            class: this.progress_ >= 100 ? 'bg-success' : 'progress-bar-animated'
          })
        ])
        : null,

      m('h5.text-center.font-weight-bold', `Всего человек: ${this.exportCount_}`)

    ]) // staff_export
  }
}
