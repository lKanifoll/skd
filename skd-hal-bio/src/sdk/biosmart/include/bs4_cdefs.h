#ifndef BS4_CDEFS_H
#define BS4_CDEFS_H

// Идентификаторы событий (DSDK_IO_EVENT::event)
#define BS4_EVENT_SYSTEM_START         (1)   // Старт системы
#define BS4_EVENT_IDENT_OK             (2)   // Идентификация успешна
#define BS4_EVENT_IDENT_FAIL           (3)   // Идентификация неудачна
#define BS4_EVENT_WAIT_FINGER          (4)   // Ожидание отпечатка
#define BS4_EVENT_WAIT_WIEGAND         (5)   // Ожидание карты
#define BS4_EVENT_IDENT_BLOCK          (6)   // Пользователь заблокирован
#define BS4_EVENT_IDENT_PROCESSING     (7)   // Ожидание результата идентификации
#define BS4_EVENT_WAIT_FINGER_WIEGAND  (8)   // Ожидание отпечатка по Wiegand
#define BS4_EVENT_TIME_SCHEDULE_FAIL   (9)   // Недопуск по временной зоне
#define BS4_EVENT_HOLIDAY_FAIL         (10)  // Недопуск по празднику
#define BS4_EVENT_TAMPER_SWITCH        (11)  // Срабатывание датчика вскрытия корпуса
#define BS4_EVENT_FREE_EXIT            (12)  // Режим свободного прохода
#define BS4_EVENT_ANTI_PASS_BACK       (13)  // Недопуск по антипассбэк
#define BS4_EVENT_CRACK_DOOR           (14)  // Взлом двери
#define BS4_EVENT_FIRE_ALARM           (15)  // Пожарная тревога

// Идентификаторы периферии (DSDK_IO_EVENT::out)
#define BS4_OUT_LED_RED                (1)  // Красный светодиод
#define BS4_OUT_LED_GREEN              (2)  // Зеленый светодиод
#define BS4_OUT_LED_BLUE               (3)  // Синий светодиод
#define BS4_OUT_RELAY_1_BUR            (4)  // Реле №1 БУР
#define BS4_OUT_SPEAKER                (5)  // Звукоизлучатель
#define BS4_OUT_RELAY_2_BUR            (6)  // Реле №2 БУР
#define BS4_OUT_OPTORELAY              (7)  // Бортовое оптореле


// системные параметры
#define BS4_SYS_KEY_IDENT_TYPE                     (0)
#define BS4_SYS_KEY_IDENT_MODE                     (1)
#define BS4_SYS_KEY_SCAN_TYPE                      (2) // ro
#define BS4_SYS_KEY_SCAN_FAR                       (3)
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE             (4)
#define BS4_SYS_KEY_SCAN_SPEED                     (5)
#define BS4_SYS_KEY_CRACK_COUNT                    (6) // 0 - 255
#define BS4_SYS_KEY_CRACK_TIMEOUT                  (7) // 0 - 255
#define BS4_SYS_KEY_TAMPER_ON                      (8)
#define BS4_SYS_KEY_RFID_MODE                      (9)
#define BS4_SYS_KEY_VERIFY_FROM_HOST               (10)
#define BS4_SYS_KEY_DIRECTION                      (11)
#define BS4_SYS_KEY_SENSITIVITY                    (12)
#define BS4_SYS_KEY_PORT_2_DEVICE                  (13)
#define BS4_SYS_KEY_WIEGAND_OUT_MODE               (14)
#define BS4_SYS_KEY_WIEGAND_IN_MODE                (15)
#define BS4_SYS_KEY_BYPASS_MODE                    (16)
#define BS4_SYS_KEY_BYPASS_TIMER                   (17) // 0 - 65535
#define BS4_SYS_KEY_RELAY_OUT                      (18)
#define BS4_SYS_KEY_RELAY_OUT_TIMEOUT              (19) // 0 - 65535
#define BS4_SYS_KEY_RELAY_OUT_TRIGGER_MODE         (20)
#define BS4_SYS_KEY_RELAY_OUT_BLOCK_FROM_HOST      (21)
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT             (22)
#define BS4_SYS_KEY_BUTTON_RELAY                   (23)
#define BS4_SYS_KEY_BUTTON_RELAY_TIMEOUT           (24) // 0 - 65535
#define BS4_SYS_KEY_SENSOR                         (25)
#define BS4_SYS_KEY_SENSOR_MODE                    (26)
#define BS4_SYS_KEY_SENSOR_RELAY_MODE              (27)
#define BS4_SYS_KEY_SENSOR_WTC                     (28)
#define BS4_SYS_KEY_SENSOR_CRACK_DOOR_ON           (29)
#define BS4_SYS_KEY_SENSOR_TIMER                   (30) // 0 - 65535
#define BS4_SYS_KEY_WIEGAND_OUT_DATATYPE           (31)
#define BS4_SYS_KEY_WIEGAND_OUT_PULSE_TIME         (32) // 20 - 200
#define BS4_SYS_KEY_WIEGAND_OUT_PULSE_PERIOD       (33) // 300 - 3000
#define BS4_SYS_KEY_IGNORE_TEMPLATE                (34)
#define BS4_SYS_KEY_ACCESS_FINGER_ON_CARD          (35)
#define BS4_SYS_KEY_FACILITY_CODE_WIEGAND          (36) // 0 - 255
#define BS4_SYS_KEY_FIRE_SENSOR                    (37)



// BS4_SYS_KEY_IDENT_TYPE - тип идентификатора
#define BS4_SYS_KEY_IDENT_TYPE_TEMPL_OR_CARD       (0)  // тип идентификатора Отпечаток или карта
#define BS4_SYS_KEY_IDENT_TYPE_TEMPL_AND_CARD      (1)  // тип идентификатора Карта + отпечаток
#define BS4_SYS_KEY_IDENT_TYPE_TEMPL_ON_CARD       (4)  // тип идентификатора Отпечаток или Карта Smart ID


// BS4_SYS_KEY_SCAN_FAR - точность распознавания
#define BS4_SYS_KEY_SCAN_FAR_10000               (0x33)  // точность распознавания 1/10,000
#define BS4_SYS_KEY_SCAN_FAR_100000              (0x34)  // точность распознавания 1/100,000
#define BS4_SYS_KEY_SCAN_FAR_1000000             (0x35)  // точность распознавания 1/1,000,000
#define BS4_SYS_KEY_SCAN_FAR_10000000            (0x36)  // точность распознавания 1/10,000,000
#define BS4_SYS_KEY_SCAN_FAR_100000000           (0x37)  // точность распознавания 1/100,000,000
#define BS4_SYS_KEY_SCAN_FAR_AUTO_NORMAL         (0x50)  // точность распознавания авто нормальный режим
#define BS4_SYS_KEY_SCAN_FAR_AUTO_STRICT         (0x51)  // точность распознавания авто строгий режим
#define BS4_SYS_KEY_SCAN_FAR_AUTO_STRICTEST      (0x52)  // точность распознавания авто строжайший режим


// BS4_SYS_KEY_SCAN_FINGER_ROTATE - допустимый угол поворота
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE_15        (0x31)  // допустимый угол поворота отпечатка 15
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE_30        (0x32)  // допустимый угол поворота отпечатка 30
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE_45        (0x33)  // допустимый угол поворота отпечатка 45
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE_60        (0x34)  // допустимый угол поворота отпечатка 60
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE_75        (0x35)  // допустимый угол поворота отпечатка 75
#define BS4_SYS_KEY_SCAN_FINGER_ROTATE_90        (0x36)  // допустимый угол поворота отпечатка 90


// BS4_SYS_KEY_SCAN_SPEED - скорость распознавания
#define BS4_SYS_KEY_SCAN_SPEED_NORMAL            (0x30)  // скорость распознавания: нормальная
#define BS4_SYS_KEY_SCAN_SPEED_FAST_MODE_1       (0x31)  // скорость распознавания: быстрый режим 1
#define BS4_SYS_KEY_SCAN_SPEED_FAST_MODE_2       (0x32)  // скорость распознавания: быстрый режим 2
#define BS4_SYS_KEY_SCAN_SPEED_FAST_MODE_3       (0x33)  // скорость распознавания: быстрый режим 3
#define BS4_SYS_KEY_SCAN_SPEED_FAST_MODE_4       (0x34)  // скорость распознавания: быстрый режим 4
#define BS4_SYS_KEY_SCAN_SPEED_FAST_MODE_5       (0x35)  // скорость распознавания: быстрый режим 5
#define BS4_SYS_KEY_SCAN_SPEED_AUTO              (0x36)  // скорость распознавания: авто


// BS4_SYS_KEY_TAMPER_ON - контроль вскрытия корпуса
#define BS4_SYS_KEY_TAMPER_ON_OFF                (0) // отключено
#define BS4_SYS_KEY_TAMPER_ON_ON                 (1) // включено


// BS4_SYS_KEY_RFID_MODE - встроенный считыватель карт
#define BS4_SYS_KEY_RFID_MODE_ON                   (0) // включено !!!
#define BS4_SYS_KEY_RFID_MODE_OFF                  (1) // отключено


// BS4_SYS_KEY_VERIFY_FROM_HOST - подтверждение прохода
#define BS4_SYS_KEY_VERIFY_FROM_HOST_OFF           (0) // выключено
#define BS4_SYS_KEY_VERIFY_FROM_HOST_ON            (1) // включено
#define BS4_SYS_KEY_VERIFY_FROM_HOST_ON_CARD       (2) // включено только для прохода по карте


// BS4_SYS_KEY_DIRECTION - направление прохода
#define BS4_SYS_KEY_DIRECTION_NONE                  (0)  // направление прохода: не назначено
#define BS4_SYS_KEY_DIRECTION_IN                    (1)  // направление прохода: вход
#define BS4_SYS_KEY_DIRECTION_OUT                   (2)  // направление прохода: выход


// BS4_SYS_KEY_SENSITIVITY - чувствительность сенсора
#define BS4_SYS_KEY_SENSITIVITY_LOW                 (0x30)  // чувствительность сенсора: низкая
#define BS4_SYS_KEY_SENSITIVITY_MID                 (0x34)  // чувствительность сенсора: средняя
#define BS4_SYS_KEY_SENSITIVITY_HIGH                (0x37)  // чувствительность сенсора: высокая


// BS4_SYS_KEY_WIEGAND_OUT_MODE - тип wiegand выхода
#define BS4_SYS_KEY_WIEGAND_OUT_MODE_NONE           (0)   // тип wiegand выхода: не используется
#define BS4_SYS_KEY_WIEGAND_OUT_MODE_26_WP          (1)   // тип wiegand выхода: Wiegand-26 (W/P)
#define BS4_SYS_KEY_WIEGAND_OUT_MODE_32             (2)   // тип wiegand выхода: Wiegand-32


// BS4_SYS_KEY_WIEGAND_IN_MODE - тип wiegand входа
#define BS4_SYS_KEY_WIEGAND_IN_MODE_NONE           (0)   // тип wiegand входа: не используется
#define BS4_SYS_KEY_WIEGAND_IN_MODE_26             (1)   // тип wiegand входа: Wiegand-26
#define BS4_SYS_KEY_WIEGAND_IN_MODE_26_WP          (2)   // тип wiegand входа: Wiegand-26 (W/P)
#define BS4_SYS_KEY_WIEGAND_IN_MODE_32             (3)   // тип wiegand входа: Wiegand-32


// BS4_SYS_KEY_BYPASS_MODE - режим bypass
#define BS4_SYS_KEY_BYPASS_MODE_OFF                (0) // выключено
#define BS4_SYS_KEY_BYPASS_MODE_ON                 (1) // включено


// BS4_SYS_KEY_RELAY_OUT - реле
#define BS4_SYS_KEY_RELAY_OUT_INTERNAL              (0) // реле бортовое
#define BS4_SYS_KEY_RELAY_OUT_1_BUR                 (1) // реле №1 БУР
#define BS4_SYS_KEY_RELAY_OUT_2_BUR                 (2) // реле №2 БУР


// BS4_SYS_KEY_RELAY_OUT_TRIGGER_MODE - режим триггера
#define BS4_SYS_KEY_RELAY_OUT_TRIGGER_MODE_OFF      (0) // отключено
#define BS4_SYS_KEY_RELAY_OUT_TRIGGER_MODE_ON       (1) // включено


// BS4_SYS_KEY_RELAY_OUT_BLOCK_FROM_HOST - режим блокировки из мониторинга
#define BS4_SYS_KEY_RELAY_OUT_BLOCK_FROM_HOST_TIMER  (0) // по таймеру
#define BS4_SYS_KEY_RELAY_OUT_BLOCK_FROM_HOST_MANUAL (1) // ручной


// BS4_SYS_KEY_BUTTON_RELAY - кнопка управления реле
#define BS4_SYS_KEY_BUTTON_RELAY_INTERNAL              (0) // реле бортовое
#define BS4_SYS_KEY_BUTTON_RELAY_1_BUR                 (1) // реле №1 БУР
#define BS4_SYS_KEY_BUTTON_RELAY_2_BUR                 (2) // реле №2 БУР


// BS4_SYS_KEY_BUTTON_RELAY_INPUT -
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT_NONE                  (0) // нет
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT_INTERNAL              (1) // вход бортовой
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT_1_BUR                 (2) // вход №1 БУР
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT_2_BUR                 (3) // вход №2 БУР
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT_3_BUR                 (4) // вход №2 БУР
#define BS4_SYS_KEY_BUTTON_RELAY_INPUT_4_BUR                 (5) // вход №2 БУР


// BS4_SYS_KEY_SENSOR - датчик прохода
#define BS4_SYS_KEY_SENSOR_NONE                  (0) // нет
#define BS4_SYS_KEY_SENSOR_INTERNAL              (1) // вход бортовой
#define BS4_SYS_KEY_SENSOR_1_BUR                 (2) // вход №1 БУР
#define BS4_SYS_KEY_SENSOR_2_BUR                 (3) // вход №2 БУР
#define BS4_SYS_KEY_SENSOR_3_BUR                 (4) // вход №2 БУР
#define BS4_SYS_KEY_SENSOR_4_BUR                 (5) // вход №2 БУР


// BS4_SYS_KEY_SENSOR_MODE - активное состояние
#define BS4_SYS_KEY_SENSOR_MODE_HIGH             (0) // высокий уровень
#define BS4_SYS_KEY_SENSOR_MODE_LOW              (1) // низкий уровень


// BS4_SYS_KEY_SENSOR_RELAY_MODE - режим разблокировки выходного реле
#define BS4_SYS_KEY_SENSOR_RELAY_MODE_OPEN_DOOR  (0) // по открыванию двери
#define BS4_SYS_KEY_SENSOR_RELAY_MODE_CLOSE_DOOR (1) // по закрыванию двери


// BS4_SYS_KEY_SENSOR_WTC - учитывать факт прохода
#define BS4_SYS_KEY_SENSOR_WTC_NO                (0) // нет
#define BS4_SYS_KEY_SENSOR_WTC_YES               (1) // да


// BS4_SYS_KEY_SENSOR_CRACK_DOOR_ON - взлом двери
#define BS4_SYS_KEY_SENSOR_CRACK_DOOR_ON_NO      (0) // нет
#define BS4_SYS_KEY_SENSOR_CRACK_DOOR_ON_YES     (1) // да


// BS4_SYS_KEY_WIEGAND_OUT_DATATYPE - тип данных wiegand
#define BS4_SYS_KEY_WIEGAND_OUT_DATATYPE_UID        (0)
#define BS4_SYS_KEY_WIEGAND_OUT_DATATYPE_UID_CARDID (1)


// BS4_SYS_KEY_IGNORE_TEMPLATE - проход без биометрической информации
#define BS4_SYS_KEY_IGNORE_TEMPLATE_NO      (0) // нет
#define BS4_SYS_KEY_IGNORE_TEMPLATE_YES     (1) // да


// BS4_SYS_KEY_ACCESS_FINGER_ON_CARD - доступ в режиме отпечаток на карте
#define BS4_SYS_KEY_ACCESS_FINGER_ON_CARD_NO   (0) // нет
#define BS4_SYS_KEY_ACCESS_FINGER_ON_CARD_YES  (1) // да

// BS4_SYS_KEY_FIRE_SENSOR - вход датчика тревоги
#define BS4_SYS_KEY_FIRE_SENSOR_NONE                  (0) // нет
#define BS4_SYS_KEY_FIRE_SENSOR_INTERNAL              (1) // вход бортовой
#define BS4_SYS_KEY_FIRE_SENSOR_1_BUR                 (2) // вход №1 БУР
#define BS4_SYS_KEY_FIRE_SENSOR_2_BUR                 (3) // вход №2 БУР
#define BS4_SYS_KEY_FIRE_SENSOR_3_BUR                 (4) // вход №2 БУР
#define BS4_SYS_KEY_FIRE_SENSOR_4_BUR                 (5) // вход №2 БУР

#endif // BS4_CDEFS_H
