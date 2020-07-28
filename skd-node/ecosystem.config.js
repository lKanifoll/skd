module.exports = {
  apps : [{
    name: 'REST',
    script: 'server.js',

    // Options reference: https://pm2.io/doc/en/runtime/reference/ecosystem-file/
    instances: 1,
    autorestart: true,
    watch: true,
    ignore_watch: ['swagger/*', 'firmware.update', 'images/*', 'osdp_firmware.update', 'cert/server.*', 'public/app.*', 'public-global/app.*', 'licence/*', 'cert/*'],
    env: {
      NODE_ENV: 'development'
    },
    env_production: {
      NODE_ENV: 'production'
    }
  }]
};
