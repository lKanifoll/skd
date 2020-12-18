const yaml = require('js-yaml')
const path = require('path')
const intel = require('intel')
const fs = require('fs')
const StaffPropertyModel = require(path.join(__dirname, '../nosql/staff-property'))
const DirectoryModel = require(path.join(__dirname, '../nosql/directory'))

let basePath = path.join(__dirname, '../swagger')
const log = intel.getLogger('REST.SWAGGER-GENERATOR')

const staffInternal = [
  {
    name: 'uuid',
    type: 'string',
    required: true,
    pattern: '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i'
  }, {
    name: 'access_point',
    type: 'string',
    required: true
  }, {
    name: 'cards',
    type: 'array',
    items: { type: 'string' },
    required: true,
  }, {
    name: 'access_profile',
    type: 'string',
    required: true,
    pattern: '/^$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
  }, {
    name: 'pin',
    type: 'string',
    maxLength: 8,
    required: true
  }, {
    name: 'banned',
    type: 'boolean',
    required: false
  }, {
    name: 'biometry',
    type: 'object',
    required: false,
    schema: {
      required: [ 'user_uuid', 'biometry_uuid' ],
      properties: {
        card_code: {
          type: 'string'
        },
        models: {
          type: 'array',
          items: {
            type: 'object'
          }
        }
      }
    }
  }, {
    name: 'car_number',
    type: 'string',
    display_name: 'Автомобиль',
    value_directory: 'Автомобиль',
    pattern: '/^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{3,9}$/i',
    required: false
  }
]

function propsToDsc(props, obj) {
  props.forEach(prop => {
    obj[prop.name] = {}
    Object.keys(prop).forEach(key => {
      if (key !== 'name') {
        obj[prop.name][key] = prop[key]
      }
    })
  })
}

class SwaggerGenerator {
  static get STAFF_INTERNAL() { return staffInternal }

  static set basePath(path) { basePath = path }

  static checkStaffExists() {
    return new Promise(resolve => {
      fs.access(path.join(basePath, 'definitions/staff.yaml'), fs.constants.F_OK, err => {
        resolve(!err)
      })
    })
  }

  static async generateStaff() {
    const props = await StaffPropertyModel.readAll()
    const dirs = await DirectoryModel.readAll()

    let dir
    props.forEach(prop => {
      switch (prop.type) {
        case 'directory_entry':
          dir = dirs.find(item => item.name === prop.value_directory)
          if (dir) { prop.type = dir.value_type === 'integer' ? 'integer' : 'string' }
          else { prop.type = 'string' }
          break
        case 'string': prop.type = 'string'; prop.minLength = 1; break
      }
    })

    const properties = {}
    propsToDsc(props.map(prop => prop.json()), properties)
    propsToDsc(this.STAFF_INTERNAL, properties)

    const staff = {
      type: 'object',
      required: props.filter(prop => prop.required).map(prop => {
        if (prop.required) { return prop.name }
      }).concat(this.STAFF_INTERNAL.filter(prop => prop.required).map(prop => prop.name)),
      properties: properties
    }

    delete staff.properties.name.default
    delete staff.properties.surname.default
    delete staff.properties.second_name.default

    try {
      const dmp = yaml.dump({ staff: staff })
      fs.writeFileSync(path.join(basePath, 'definitions/staff.yaml'), dmp)
      log.info(`Successfully generated staff swagger definition`)
    } catch (err) {
      log.error(`Error dumping props to yaml: ${err.message}`)
    }
  }
}

module.exports = SwaggerGenerator
