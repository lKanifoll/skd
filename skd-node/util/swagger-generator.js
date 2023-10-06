const yaml = require('js-yaml')
const path = require('path')
const intel = require('intel')
const fs = require('fs')
const VisitorPropertyModel = require(path.join(__dirname, '../nosql/visitor-property'))
const StaffPropertyModel = require(path.join(__dirname, '../nosql/staff-property'))
const DirectoryModel = require(path.join(__dirname, '../nosql/directory'))

let basePath = path.join(__dirname, '../swagger')
const log = intel.getLogger('REST.SWAGGER-GENERATOR')

const VISITOR_INTERNAL_REQUIRED = [
  'uuid'
]

const STAFF_INTERNAL_REQUIRED = [
  'uuid', 'access_point', 'cards', 'access_profiles', 'pin'
]

const VISITOR_INTERNAL = {
  comment: {
    type: 'string'
  },
  first_access: {
    type: 'string',
    description: 'First visitor access ms'
  },
  last_access: {
    type: 'string',
    description: 'Last visitor access ms'
  },
  identifier_format: {
    type: 'string',
    enum: ['', 'qr', 'barcode', 'card']
  },
  status: {
    type: 'string',
    enum: ['', 'WAITING', 'ACTIVE:INNER', 'ACTIVE:OUTER', 'BANNED', 'NOT-COME', 'ARCHIVE', 'VIOLATION']
  },
  surname: {
    type: 'string'
  },
  name: {
    type: 'string'
  },
  second_name: {
    type: 'string'
  },
  uuid: {
    type: 'string',
    pattern: '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
    description: "User UUID"
  },
  code: {
    type: 'string',
    pattern: '^[1-9]\\d*$',
    description: 'identifier code'
  },
  access_profiles: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        uuid: { type: 'string' },
        from: { type: 'integer'},
        to:   { type: 'string'}  }
    },
    description: 'User\'s access profiles list'
  },
  car_number: {
    type: 'string',
    pattern: '/^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{3,9}$/i'
  }
};

const STAFF_INTERNAL = {
  uuid: {
    type: 'string',
    pattern: '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
    description: 'User UUID'
  },

  access_point: {
    type: 'string',
    pattern: '/^$|^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$/i',
    description: 'Personal access point'
  },

  cards: {
    type: 'array',
    items: { type: 'string', pattern: '^[1-9]\\d*$' },
    description: 'Employee cards codes list'
  },

  access_profiles: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        uuid: { type: 'string' },
        from: { type: 'integer'},
        to:   { type: 'string'} }
    },
    description: 'User\'s access profiles list'
  },

  pin: {
    type: 'string',
    maxLength: 8,
    description: 'Personal pin code'
  },

  banned: {
    type: 'boolean',
    description: 'User banned for accessing any access point or not'
  },

  biometry: {
    required: ['card_code', 'models'],
    properties: {
      card_code: {
        type: 'string',
        pattern: '^[1-9]\\d*$', // '\\' - escaping '\' char for generated yaml
        description: 'Staff biometry card code'
      },
      models: {
        type: 'array',
        items: { type: 'string' },
        description: 'Models of biometry readers for which employee has bio data saved in system'
      }
    },
    description: 'Describes staff biometry data'
  },

  car_number: {
    type: 'string',
    pattern: '/^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{3,9}$/i',
  }
}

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

  static set basePath(path) { basePath = path }

  static get basePath() { return basePath}

  /**
   *
   * @returns {Promise<boolean>}
   */
  static checkUserExists(type) {
    return new Promise(resolve => {
      fs.access(path.join(basePath, `definitions/${type}.yaml`), fs.constants.F_OK, err => {
        resolve(!err)
      })
    })
  }

  /**
   *
   * @returns {boolean}
   */
  static async checkNotExistsAndChanged(type) {
    if (!SwaggerGenerator.checkUserExists(type)) { return true }

    let oldFile

    try {
      oldFile = await new Promise((resolve, reject) => {
        fs.readFile(path.join(basePath, `definitions/${type}.yaml`), (err, data) => {
          if (err) { reject(`Error reading file: ${err.message}`) }
          else { resolve(data.toString()) }
        })
      })
    } catch (err) {
      log.error(err)
      return true
    }

    const oldYaml = yaml.load(oldFile)
    if (!oldYaml || !oldYaml[type]) { return true }

    const oldUser = oldYaml[type]
    const newUser = await SwaggerGenerator.getUserYaml(type)

    const oldKeys = Object.keys(oldUser.properties)
    const newKeys = Object.keys(newUser.properties)

    if (oldKeys.length !== newKeys.length) { return true }
    if (oldUser.required.length !== newUser.required.length)

    for (const required of newUser.required) {
      if (oldUser.required.indexOf(required) === -1) { return true }
    }

    const usersProperties = ['display_name', 'show_in_search', 'type']
    for (const key in newUser.properties) {
      if (!(key in oldUser.properties)) { return true }

      if (key in STAFF_INTERNAL) { continue }

      const oldProperty = oldUser.properties[key]
      const newProperty = newUser.properties[key]

      for (const property of usersProperties) {
        if (oldProperty[property] !== newProperty[property]) {
          return true
        }
      }
    }

    return false
  }

  static async getUserYaml(type) {
    const isStaff = type === 'staff'
    const Model = isStaff ? StaffPropertyModel : VisitorPropertyModel
    const internal = isStaff ? STAFF_INTERNAL : VISITOR_INTERNAL
    const internalRequired = isStaff ? STAFF_INTERNAL_REQUIRED : VISITOR_INTERNAL_REQUIRED
    const props = await Model.readAll()
    const dirs = await DirectoryModel.readAll()

    props.forEach(prop => {
      let dir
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
    propsToDsc(Object.keys(internal).map(key => ({ ...internal[key], name: key })), properties)
    Object.keys(properties).forEach(item => {
      const prop = properties[item]
      delete prop.display_name
      delete prop.required
      delete prop.show_in_search
      delete prop.value_directory
    })

    const staff = {
      type: 'object',
      required: props.filter(prop => prop.required).map(prop => {
        if (prop.required) { return prop.name }
      }).concat(internalRequired),
      properties: properties
    }

    delete staff.properties.name.default
    delete staff.properties.surname.default
    delete staff.properties.second_name.default

    return staff
  }

  static async generateDefinition(type) {
    const user = await SwaggerGenerator.getUserYaml(type)
    try {
      const dmp = yaml.dump({ [type]: user })
      fs.writeFileSync(path.join(basePath, `definitions/${type}.yaml`), dmp)
      log.info(`Successfully generated ${type} swagger definition`)
    } catch (err) {
      log.error(`Error dumping props to yaml: ${err.message}`)
    }
  }
}

module.exports = SwaggerGenerator
