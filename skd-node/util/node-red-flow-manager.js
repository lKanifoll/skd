const axios = require('axios');
const https = require('https');
const intel = require('intel');
const NODE_RED_ADMIN_API = 'https://localhost:8000';
const ROUTER_FLOW_ID = '5f6e06d5.c6dd48';
const agent = new https.Agent({ rejectUnauthorized: false });
/**
 * Класс NodeRedFlowManager предоставляет методы для управления потоками Node-RED.
 * @class
 */
class NodeRedFlowManager {
  /**
   * Объект, содержащий карту соответствий id и типов точек доступа.
   * @static
   */
  static switchIdMap = {
    'single': 'cb969ef71a78f84c',
    'double': 'beb090328191b36c',
    'turnstile': 'b439f24a98226aaf',
    'turnstile_with_card_box': '1756d39b1d4de8fc',
    'barrier': '59ce937bebaa95b4',
    'lift': '1a54f028e02d5b24',
    'mantrap': '74ae2b14.ab8354'
  }

  /**
   * Логгер
   * @static
   */
  static log = intel.getLogger('UTILS.NODE_RED_FLOW_MANAGER')

  static #username = 'admin'
  static #password = 'abc12345'

  /**
   * Статический метод для аутентификации пользователя.
   * @returns {Promise<String>} Токен доступа.
   * @throws {Error} Ошибка при аутентификации.
   * @static
   */
  static async authenticate() {
    try {
      const response = await axios.post(`${NODE_RED_ADMIN_API}/auth/token`, {
        client_id: 'node-red-admin',
        grant_type: 'password',
        scope: '*',
        username: this.#username,
        password: this.#password
      }, {httpsAgent: agent});
      return response.data.access_token;
    } catch (err) {
      this.log.error('Authentication error:', err);
      throw err;
    }
  }

  /**
   * Проверяет, существует ли поток с заданным идентификатором.
   * @param {String} id - Идентификатор потока.
   * @returns {Promise<Boolean>} Возвращает true, если поток существует, иначе false.
   * @throws {Error} Ошибка при получении списка потоков.
   * @static
   */
  static async exists(id) {
    try {
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: { 'Authorization': `Bearer ${token}` }
      };

      // Получаем список всех потоков
      const response = await axios.get(`${NODE_RED_ADMIN_API}/flows`, config);

      // Проверяем, есть ли поток с заданным идентификатором
      return response.data.some(flow => flow.id === id);
    } catch (err) {
      this.log.error('Error checking flow existence:', err);
      throw err;
    }
  }

  /**
   * Создает новый поток и связывает его с существующим потоком маршрутизатора.
   * @param {String} name - Имя нового потока.
   * @param {String} accessPointType - Тип точки доступа.
   * @param {String} id - Идентификатор нового потока.
   * @param {Array} flow - Набор нод для нового потока.
   * @throws {Error} Ошибка при создании и связывании потока.
   * @static
   */
  static async createAndLinkFlow(name, accessPointType, id, flow) {
    try {
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: { 'Authorization': `Bearer ${token}` }
      };

      // Создаем новую входную ноду для нового потока
      const linkInNode = flow.find(node => node.type === 'link in');
      const newLinkOutId = id;

      // Связываем входную ноду с новой выходной нодой в потоке роутера
      linkInNode.links = [newLinkOutId];

      const newFlow = {
        id: id,
        label: name,
        nodes: flow,
        configs: []
      };

      // Создаем новый поток
      let response = await axios.post(`${NODE_RED_ADMIN_API}/flow`, newFlow, config);
      this.log.debug('Flow created:', response.data);

      // Сохраняем id узла 'link in' нового потока
      const newLinkId = linkInNode.id;

      // Получаем текущий поток роутера
      response = await axios.get(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, config);
      const routerFlow = response.data;

      // Находим узел 'switch' для заданного типа точки
      const switchNode = routerFlow.nodes.find(node => node.type === 'switch' && node.id === this.switchIdMap[accessPointType]);

      // Добавляем новую ветку в узел 'switch' для кастомного алгоритма
      const ruleIndex = switchNode.rules.push({
        t: "eq",
        v: id,
        vt: "str"
      }) - 1; // индекс нового правила

      // Увеличиваем количество выходов у узла 'switch'
      switchNode.outputs = switchNode.rules.length;

      // Найти последний link out узел в узле switch
      const lastLinkOutNode = routerFlow.nodes
        .filter(node => node.type === 'link out' && switchNode.wires.flat().includes(node.id))
        .sort((nodeA, nodeB) => nodeB.y - nodeA.y)[0]; // сортируем чтобы взять узел с наибольшим значением y

      // Если есть последний узел link out, то y координата нового узла будет y последнего узла + 40, иначе будет y координата узла switch + 100
      const newY = lastLinkOutNode ? lastLinkOutNode.y + 40 : switchNode.y + 100;
      const newX = lastLinkOutNode ? lastLinkOutNode.x : switchNode.x + 100;

      // Создаем новую ноду 'link out' для нового потока и связываем ее с узлом 'switch' и 'link in' нового потока
      const newLinkOutNode = {
        id: newLinkOutId,
        type: 'link out',
        z: ROUTER_FLOW_ID,
        name: name,
        links: [newLinkId],
        x: newX,
        y: newY,
        wires: []
      };
      routerFlow.nodes.push(newLinkOutNode);

      // Связываем новый узел 'link out' с узлом 'switch'
      switchNode.wires[ruleIndex] = [newLinkOutNode.id];

      // Обновляем поток роутера
      response = await axios.put(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, routerFlow, config);
      this.log.debug('Router flow updated:', response.data);
    } catch (err) {
      this.log.error('Error creating and linking flow:', err);
      throw err;
    }
  }

  /**
   * Удаляет существующий поток.
   * @param {String} id - Идентификатор потока для удаления.
   * @throws {Error} Ошибка при удалении потока.
   * @static
   */
  static async deleteFlow(id) {
    try {
      // Производим аутентификацию
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: { 'Authorization': `Bearer ${token}` }
      };

      // Получаем текущий поток роутера
      let response = await axios.get(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, config);
      const routerFlow = response.data;

      // Находим узел 'link out', связанный с кастомным алгоритмом
      const linkOutNode = routerFlow.nodes.find(node => node.id === id && node.type === 'link out');
      if (!linkOutNode) {
        throw new Error('No link out node associated with custom algorithm found');
      }

      // Получаем id узла 'link in', на который ссылается узел 'link out'
      const linkInId = linkOutNode.links[0];

      // Получаем все узлы
      response = await axios.get(`${NODE_RED_ADMIN_API}/flows`, config);
      const allNodes = response.data;

      // Находим узел 'link in' с нужным id
      const linkInNode = allNodes.find(node => node.id === linkInId);
      if (!linkInNode) {
        throw new Error('No link in node associated with custom algorithm found');
      }

      // Удаляем поток
      response = await axios.delete(`${NODE_RED_ADMIN_API}/flow/${linkInNode.z}`, config);
      this.log.debug('Flow deleted:', response.data);

      // Удаляем узел 'link out' из потока роутера
      const linkOutNodeIndex = routerFlow.nodes.findIndex(node => node.id === id);
      if (linkOutNodeIndex !== -1) {
        routerFlow.nodes.splice(linkOutNodeIndex, 1);
      }

      // Находим все узлы 'switch' и для каждого из них:
      // удаляем правило и связанный провод, обновляем количество выходов
      routerFlow.nodes.forEach(node => {
        if (node.type === 'switch' && node.wires.some(wire => wire.includes(id))) {
          const ruleIndex = node.rules.findIndex(rule => rule.v === id);
          if (ruleIndex !== -1) {
            node.rules.splice(ruleIndex, 1);
            node.wires.splice(ruleIndex, 1);
          }
          node.outputs = node.rules.length;
        }
      });

      // Обновляем поток роутера
      response = await axios.put(`${NODE_RED_ADMIN_API}/flow/${ROUTER_FLOW_ID}`, routerFlow, config);
      this.log.debug('Router flow updated:', response.data);
    } catch (err) {
      this.log.error('Error deleting flow:', err);
      throw err;
    }
  }

  /**
   * Получает все потоки из Node-RED.
   * @throws {Error} Ошибка при получении потоков.
   * @returns {Promise<Array>} Промис, который разрешается в массиве объектов, представляющих потоки.
   * @static
   */
  static async getAllFlows() {
    try {
      // Производим аутентификацию
      const token = await this.authenticate();

      const config = {
        httpsAgent: agent,
        headers: { 'Authorization': `Bearer ${token}` }
      };

      // Получаем список всех потоков
      const response = await axios.get(`${NODE_RED_ADMIN_API}/flows`, config);

      // Возвращаем потоки
      return response.data;
    } catch (err) {
      this.log.error('Error getting all flows:', err);
      throw err;
    }
  }

}

module.exports = NodeRedFlowManager;
