const axios = require('axios')
const https = require('https')
const intel = require('intel')
const NODE_RED_ADMIN_API = 'https://localhost:8000'
const ROUTER_FLOW_ID = '5f6e06d5.c6dd48'
const agent = new https.Agent({rejectUnauthorized: false})

module.exports = class FlowManager {
  constructor(name, accessPointType, id, flow) {
    this.name = name
    this.accessPointType = accessPointType
    this.id = id
    this.flow = flow
    this.token = null
    this.username = 'admin'
    this.password = 'abc12345'
    this.switchIdMap = {
      'single': 'cb969ef71a78f84c',
      'double': 'beb090328191b36c',
      'turnstile': 'b439f24a98226aaf',
      'turnstile_with_card_box': '1756d39b1d4de8fc',
      'barrier': '59ce937bebaa95b4',
      'lift': '1a54f028e02d5b24',
      'mantrap': '74ae2b14.ab8354'
    }
    this.log = intel.getLogger('UTILS.NODE_RED_FLOW_MANAGER')
  }

  async authenticate() {
    try {
      const response = await axios.post(`${NODE_RED_ADMIN_API}/auth/token`, {
        client_id: 'node-red-admin',
        grant_type: 'password',
        scope: '*',
        username: this.username,
        password: this.password
      }, {httpsAgent: agent})
      this.token = response.data.access_token
    } catch (err) {
      this.log.error('Authentication error:', err)
      throw err
    }
  }

  async createAndLinkFlow() {
    try {
      // Если токен отсутствует, производим аутентификацию
      if (!this.token) {
        await this.authenticate()
      }

      const config = {
        httpsAgent: agent,
        headers: {'Authorization': `Bearer ${this.token}`}
      }

      // Создаем новую входную ноду для нового потока
      const linkInNode = this.flow.find(node => node.type === 'link in')
      const newLinkOutId = this.id

      // Связываем входную ноду с новой выходной нодой в потоке роутера
      linkInNode.links = [newLinkOutId]

      const newFlow = {
        id: this.id,
        label: this.name,
        nodes: this.flow,
        configs: []
      }

      // Создаем новый поток
      let response = await axios.post(`${NODE_RED_ADMIN_API}/flow`, newFlow, config)
      this.log.debug('Flow created:', response.data)

      // Сохраняем id узла 'link in' нового потока
      const newLinkId = linkInNode.id

      // Получаем текущий поток роутера
      response = await axios.get(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, config)
      const routerFlow = response.data

      // Находим узел 'switch' для заданного типа точки
      const switchNode = routerFlow.nodes.find(node => node.type === 'switch' && node.id === this.switchIdMap[this.accessPointType])

      // Добавляем новую ветку в узел 'switch' для кастомного алгоритма
      const ruleIndex = switchNode.rules.push({
        t: "eq",
        v: this.id,
        vt: "str"
      }) - 1 // индекс нового правила

      // Увеличиваем количество выходов у узла 'switch'
      switchNode.outputs = switchNode.rules.length

      // Найти последний link out узел в узле switch
      const lastLinkOutNode = routerFlow.nodes
        .filter(node => node.type === 'link out' && switchNode.wires.flat().includes(node.id))
        .sort((nodeA, nodeB) => nodeB.y - nodeA.y)[0] // сортируем чтобы взять узел с наибольшим значением y

      // Если есть последний узел link out, то y координата нового узла будет y последнего узла + 40, иначе будет y координата узла switch + 100
      const newY = lastLinkOutNode ? lastLinkOutNode.y + 40 : switchNode.y + 100
      const newX = lastLinkOutNode ? lastLinkOutNode.x : switchNode.x + 100

      // Создаем новый узел 'link out'
      const newLinkOutNode = {
        id: newLinkOutId,
        type: 'link out',
        z: ROUTER_FLOW_ID,
        name: '',
        links: [newLinkId], // Используем id узла 'link in' вместо id потока
        x: newX,
        y: newY,
        wires: []
      }

      // Добавляем новую связь в узел 'switch'
      switchNode.wires[ruleIndex] = [newLinkOutId]

      // Добавляем новый узел 'link out' в поток
      routerFlow.nodes.push(newLinkOutNode)

      // Обновляем поток роутера
      response = await axios.put(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, routerFlow, config)
      this.log.debug('Router updated:', response.data)

    } catch (err) {
      if (err.response && err.response.status === 401) {
        this.log.error('Token expired, re-authenticating...')
        await this.authenticate()
        return this.createAndLinkFlow()
      } else {
        this.log.error(err)
      }
    }
  }

}