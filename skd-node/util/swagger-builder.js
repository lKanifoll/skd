/**
 * Module to build swagger middleware
 * @module util/swagger-builder
 * @see SwaggerBuilder
 */

const createMiddleware = require('@apidevtools/swagger-express-middleware')

/**
 * @class SwaggerBuilder implements swagger middleware builder
 * @alias SwaggerBuilder
 */
class SwaggerBuilder {

  /**
   * Build swagger middleware
   * @param {object} app         - express application instance
   * @param {string} swaggerPath - swagger API description path
   * @returns {object} swagger middlewares map
   */
  static build(app, swaggerPath) {
    return new Promise((resolve, reject) => {
      createMiddleware(swaggerPath, app, (err, middleware) => {
        if (err) {
          reject(new Error(`Error creating swagger middleware: ${err.message}`))
          return
        }

        const swaggerCtx = {
          metadata: middleware.metadata(),
          CORS: middleware.CORS(),
          files: middleware.files(),
          parseRequest: middleware.parseRequest(),
          validateRequest: middleware.validateRequest(),
          apiPath: middleware.files({ apiPath: '/api-docs' })
        }

        resolve(swaggerCtx)
      })
    })
  }
}

module.exports = SwaggerBuilder