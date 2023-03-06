export default {
  // Время ожидания
  close_timeout: {
    section: 'Время ожидания', sectionID: 0, name: 'close_timeout', type: 'integer', default_value: 5, description_default: 'по умолчанию: 5 сек', description: 'Время закрытия замка двери после локального открытия, сек.', min_value: 0, max_value: 30
  },
  remote_close_timeout: {
    section: 'Время ожидания', sectionID: 0, name: 'remote_close_timeout', type: 'integer', default_value: 5, description_default: 'по умолчанию: 5 сек', description: 'Время закрытия замка двери после удалённого открытия, сек.', min_value: 0, max_value: 30
  },
  door_hold_timeout: {
    section: 'Время ожидания', sectionID: 0, name: 'door_hold_timeout', type: 'integer', default_value: 5, description_default: 'по умолчанию: 5 сек', description: 'Максимальное время удержания двери, сек.', min_value: 0, max_value: 30
  },
  apb_cancel_timeout: {
    section: 'Время ожидания', sectionID: 0, name: 'apb_cancel_timeout', type: 'integer', default_value: 30, description_default: 'по умолчанию: 30 мин', description: 'Время действия ограничений зонального контроля, мин.', min_value: 1
  },
  lock_impulse_time_ms: {
    section: 'Время ожидания', sectionID: 0, name: 'lock_impulse_time_ms', type: 'integer', default_value: 1000, description_default: 'по умолчанию: 1000 мс', description: 'Длительность импульса на реле шлагбаума, мс.', min_value: 0
  },
  bruteforce_block_timeout_min: {
    section: 'Время ожидания', sectionID: 0, name: 'bruteforce_block_timeout_min', type: 'integer', default_value: 2, description_default: 'по умолчанию: 2 мин', description: 'Время блокировки двери после превышения лимита неудачных попыток доступа, мин.', min_value: 1
  },
  on_guard_set_by_code_timeout_sec: {
    section: 'Время ожидания', sectionID: 0, name: 'on_guard_set_by_code_timeout_sec', type: 'integer', default_value: 0, description_default: 'по умолчанию: 0 сек', description: 'Задержка при постановке на охрану через код на считывателе, сек.'
  },
  access_multiplicity_timeout_sec: {
    section: 'Время ожидания', sectionID: 0, name: 'access_multiplicity_timeout_sec', type: 'integer', default_value: 3, description_default: 'по умолчанию: 3 сек', description: 'Максимальное время ожидания множественного прохода, сек.'
  },
  external_access_confirmation_timeout_sec: {
    section: 'Время ожидания', sectionID: 0, name: 'external_access_confirmation_timeout_sec', type: 'integer', default_value: 3, description_default: 'по умолчанию: 3 сек', description: 'Максимальное время ожидания подтверждения прохода внешней системой, сек.'
  },
  low_privilege_access_confirmation_wait_time: {
    section: 'Время ожидания', sectionID: 0, name: 'low_privilege_access_confirmation_wait_time', type: 'integer', default_value: 20, description_default: 'по умолчанию: 20 сек.', description: 'Максимальное время ожидания подтверждения прохода кнопкой подтверждения, сек'
  },
  turnstile_block_timeout_ms: {
    section: 'Время ожидания', sectionID: 0, name: 'turnstile_block_timeout_ms', type: 'integer', default_value: 500, description_default: 'по умолчанию: 500 мс.', description: 'Время ожидания перед блокировкой турникета, мс.'
  },
  access_with_card_confirmation_timeout: {
    section: 'Время ожидания', sectionID: 0, name: 'access_with_card_confirmation_timeout', type: 'integer', default_value: 3, description_default: 'по умолчанию: 3 сек.', description: 'Максимальное время ожидания подтверждения прохода картой, сек.'
  },

  // Считыватели
  reader_activation_sound: {
    section: 'Считыватели', sectionID: 1, name: 'reader_activation_sound', type: 'boolean', default_value: true, description_default: 'по умолчанию: Да', description: 'Звуковая индикация срабатывания считывателя'
  },
  reader_activation_light: {
    section: 'Считыватели', sectionID: 1, name: 'reader_activation_light', type: 'boolean', default_value: true, description_default: 'по умолчанию: Да', description: 'Световая индикация срабатывания считывателя'
  },
  pin_code: {
    section: 'Считыватели', sectionID: 1, name: 'pin_code', type: 'string', default_value: '', description_default: 'по умолчанию: Без пин кода', description: 'Пин код точки прохода'
  },

  // Датчики
  open_sensor_nc: {
    section: 'Датчики', sectionID: 2, name: 'open_sensor_nc', type: 'boolean', default_value: true, description_default: 'по умолчанию: Да', description: 'Датчика прохода/проезда/положения двери нормально замкнутый'
  },
  barrier_up_lock_impulse: {
    section: 'Датчики', sectionID: 2, name: 'barrier_up_lock_impulse', type: 'boolean', description_default: 'по умолчанию: Нет', default_value: false, description: 'Импульсное реле подъёма шлагбаума'
  },
  barrier_has_auto_close: {
    section: 'Датчики', sectionID: 2, name: 'barrier_has_auto_close', type: 'boolean', description_default: 'по умолчанию: Нет', default_value: false, description: 'Шлагбаум закрывается самостоятельно'
  },

  // Доступ
  max_forbidden_attempts: {
    section: 'Доступ', sectionID: 3, name: 'max_forbidden_attempts', type: 'integer', default_value: 0, description_default: 'по умолчанию: Неограниченно', description: 'Количество неудачных попыток входа подряд до блокировки (0 - не ограничено)', min_value: 0
  },
  disposable_forbidden_on_side_a: {
    section: 'Доступ', sectionID: 3, name: 'disposable_forbidden_on_side_a', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Проход по разовым картам со стороны A запрещён'
  },
  disposable_forbidden_on_side_b: {
    section: 'Доступ', sectionID: 3, name: 'disposable_forbidden_on_side_b', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Проход по разовым картам со стороны B запрещён'
  },
  offline_exit: {
    section: 'Доступ', sectionID: 3, name: 'offline_exit', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Разрешить аварийный выход при потере связи'
  },
  offline_exit_from_side_a: {
    section: 'Доступ', sectionID: 3, name: 'offline_exit_from_side_a', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Аварийный выход со стороны A'
  },
  duress_access_forbidden: {
    section: 'Доступ', sectionID: 3, name: 'duress_access_forbidden', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Проход под принуждением запрещён'
  },
  access_multiplicity: {
    section: 'Доступ', sectionID: 3, name: 'access_multiplicity', type: 'integer', default_value: 1, description_default: 'по умолчанию: 1', description: 'Кол-во человек необходимое для прохода'
  },
  external_access_confirmation: {
    section: 'Доступ', sectionID: 3, name: 'external_access_confirmation', type: 'enum', default_value: 'NEVER', description_default: 'по умолчанию: Нет', values: [{ value: 'NEVER', label: 'Нет' }, { value: 'ALWAYS', label: 'Всегда' }, { value: 'ENOUGH_PRIVILEGE', label: 'При достаточном уровне привилегий' }, { value: 'NOT_ENOUGH_PRIVILEGE', label: 'При недостаточном уровне привилегий' }], description: 'Подтверждение прохода внешней системой'
  },
  confirm_access_after_external_timeout: {
    section: 'Доступ', sectionID: 3, name: 'confirm_access_after_external_timeout', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Разрешать доступ после истечения времени ожидания внешнего подтверждения'
  },
  pin_code_additional_privilege: {
    section: 'Доступ', sectionID: 3, name: 'pin_code_additional_privilege', type: 'integer', default_value: 0, description_default: 'по умолчанию: 0', description: 'Величина добавочного уровня привилегий пин кода'
  },
  on_guard_automation_point: {
    section: 'Доступ', sectionID: 3, name: 'on_guard_automation_point', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Точка прохода используется для автопостановки на охрану личной точки сотрудника'
  },
  on_guard_automation_entrance_is_b: {
    section: 'Доступ', sectionID: 3, name: 'on_guard_automation_entrance_is_b', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Сторона В используется как вход для определения автопостановки на охрану'
  },
  access_with_card_confirmation: {
    section: 'Доступ', sectionID: 3, name: 'access_with_card_confirmation', type: 'enum', default_value: 'NEVER', description_default: 'по умолчанию: Нет', values: [{ value: 'NEVER', label: 'Нет' }, { value: 'ALWAYS', label: 'Всегда' }, { value: 'ENOUGH_PRIVILEGE', label: 'При достаточном уровне привилегий' }, { value: 'NOT_ENOUGH_PRIVILEGE', label: 'При недостаточном уровне привилегий' }], description: 'Проход с подтверждением картой'
  },
  low_privilege_access_confirmation: {
    section: 'Доступ', sectionID: 3, name: 'low_privilege_access_confirmation', type: 'boolean', default_value: false, description_default: 'по умолчанию: Нет', description: 'Разрешать проход с подтверждением при недостаточном уровне привилегий'
  },
}
