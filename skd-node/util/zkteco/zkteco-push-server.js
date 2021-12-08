const router = require('express').Router()

class ZKTecoPushServer {
  constructor() {
    this.devices = {}
    this.commands = []
  }

  init() {
    router.get('/cdata', this.cdataGET.bind(this))
    router.get('/ping', this.heartbeat.bind(this))
    router.get('/getrequest', this.getrequest.bind(this))

    router.post('/push', this.pushPOST.bind(this))
    router.post('/cdata', this.cdataPOST.bind(this))
    router.post('/registry', this.registry.bind(this))
    router.post('/devicecmd', this.devicecmd.bind(this))
    router.post('/querydata', this.querydata.bind(this))

    router.put('/commands', this.setCommands.bind(this))
    return router
  }

  // Entry point
  async cdataGET(req, res) {
    if (!this.devices[req.query['SN']]) {
      return res.send('OK')
    }
    res.send(`
        registry=ok
        RegistryCode=${this.devices[req.query['SN']].registryCode}
        ServerVersion=1.0
        ServerName=Strazh
        PushProtVer=3.1.2
        ErrorDelay=10
        RequestDelay=10
        Realtime=1
        SessionID=${this.devices[req.query['SN']].sessionId} 
    `)
  }

  // Device parameters
  async cdataPOST(req, res) {
    console.log("Device parameters", req.url, req.body.toString("utf-8"))
    const table = req.query["table"]
    switch (table) {
      case "options": {
        console.log("OPTIONS", req.body.toString("utf8"))
      }
    }
    res.send('OK')
  }

  // Register device
  async registry(req, res) {
    console.log("Register device", req.url)
    const deviceInfo = {}
    const registryCode = "Uy47fxftP3"
    const sessionId = "30BFB04B2C8AECC72C01C03BFD549D15"
    req.body.toString("utf8").split(",").forEach((item) => {
      const [key, value] = item.split("=")
      deviceInfo[key] = value
    })
    this.devices[req.query['SN']] = deviceInfo
    this.devices[req.query['SN']].registryCode = registryCode
    this.devices[req.query['SN']].sessionId = sessionId
    //fs.writeFileSync(`./${req.query['SN']}.json`, JSON.stringify(devices[req.query['SN']], null, 2))
    res.setHeader('Set-Cookie', `JSESSIONID=${sessionId}; Path=/; HttpOnly`)
    res.setHeader('Content-type', 'text/plain;charset=UTF-8')
    res.send(`RegistryCode=${registryCode}`)
  }

  // Download configuration parameters
  async pushPOST(req, res) {
    console.log("Download Configuration Parameters", req.url)
    if (!this.devices[req.query['SN']]) {
      return res.send('')
    }
    res.send(`
        registry=ok
        RegistryCode=${this.devices[req.query['SN']].registryCode}
        ServerVersion=1.0
        ServerName=Strazh
        PushProtVer=3.1.2
        ErrorDelay=10
        RequestDelay=10
        Realtime=1
        SessionID=${this.devices[req.query['SN']].sessionId} 
    `)
  }

  async heartbeat(req, res) {
    console.log("Heartbeat", req.url)
    res.send("OK")
  }

  async getrequest(req, res) {
    console.log("Request commands queue", req.url)
    if (!this.devices[req.query['SN']]) {
      res.statusCode = 401
      return res.end()
    }
    res.setHeader('Content-Type', 'text/plain;charset=utf-8')
    const result = this.commands.pop() || ""
    res.send(result)
  }

  async querydata(req, res) {
    console.log("UNSEARCHABLE POST", req.url)
    console.log(req.body.toString("utf8"))
    res.send("OK")
  }

  async devicecmd(req, res) {
    if (!this.devices[req.query['SN']]) {
      res.statusCode = 401
      return res.end()
    }
    console.log("COMMAND RETURNED", req.body.toString("utf8"))
    res.send("OK")
  }

  /* TODO Debug */
  async setCommands(req, res) {
    console.log(req.body)
    this.commands.push(req.body)
    res.send("OK")
  }
}


module.exports = ZKTecoPushServer