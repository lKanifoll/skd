#ifndef PROXE_CDEFS_H
#define PROXE_CDEFS_H

#define PROXE_MAX_READERS       (6) // Максимальное количество считывателей
#define PROXE_MAX_INPUTS        (4) // Максимальное количество входов
#define PROXE_MAX_ALARM_INPUTS  (2) // Максимальное количество тревожных входов
#define PROXE_MAX_BUR_INPUTS    (4) // Максимальное количество входов БУР

#define PROXE_PRM( param ) ( (param) & 0x7F )
/**
  * создание ключа параметра по номеру считывателя
  */
#define PROXE_RDR_CRT_PRM( rdr_id, param ) ( (((rdr_id) + 1) << 7) + (param) )
/**
  * получение номера считывателя из ключа параметра
  */
#define PROXE_RDR_ID( param ) ( ((param) >> 7) - 1 )
/**
  * создание ключа параметра по номеру входа
  */
#define PROXE_INP_CRT_PRM( input, param ) ( (((input) + 1) << 11) + (param) )
/**
  * получение номера входа из ключа параметра
  */
#define PROEX_INP_ID( param ) ( ((param) >> 11) - 1 )
/**
  * создание ключа параметра по номеру тревожного входа
  */
#define PROXE_ALRM_INP_CRT_PRM( input, param ) ( (((input) + 1) << 15) + (param) )
/**
  * получение номера тревожного входа из ключа параметра
  */
#define PROXE_ALRM_INP_ID( param ) ( ((param) >> 15) - 1 )
/**
  * создание ключа параметра по номеру входа БУР
  */
#define PROXE_BUR_INP_CRT_PRM( input, param ) ( (((input) + 1) << 20) + (param) )
/**
  * получение номера входа БУР из ключа параметра
  */
#define PROXE_BUR_INP_ID( param ) ( ((param) >> 20) - 1 )


/**
  * Список идентификаторов системных параметров контроллера PROX-E и считывателей, подключенный к контроллеру
  *
  * Идентификаторы параметров, относящиеся к считывателеям генерируются следующим образом:
  * int rdr_input = 0;
  * int key = PROXE_RDR_CRT_PRM(rdr_input, PROXE_SYS_KEY_RDR_SERIAL);
  *
  * Аналогично генерируются идентификаторы для входов и тревожных входов
  */
#define PROXE_SYS_KEY_IDENT_MODE                  (0)   // режим идентификации
#define PROXE_SYS_KEY_SHELL_BREAK_CTL             (1)   // контроль вскрытия корпуса
#define PROXE_SYS_KEY_BREAK_COUNT                 (2)   // кол-во попыток взлома
#define PROXE_SYS_KEY_BREAK_TIMER                 (3)   // таймер блокировки при взломе
#define PROXE_SYS_KEY_DOOR_BREAK_CTL              (4)   // учитывать взлом двери
#define PROXE_SYS_KEY_FIRE_ALARM_MODE             (5)   // разблокировка при пожарной тревоге
#define PROXE_SYS_KEY_RELAY_BLOCK_FROM_HOST       (6)   // режим блокировки из мониторинга
#define PROXE_SYS_KEY_WOUT_MODE                   (7)   // тип wiegand выхода
#define PROXE_SYS_KEY_BYPASS_MODE                 (8)   // режим bypass
#define PROXE_SYS_KEY_ACCESS_TYPE                 (9)   // режим доступа
// common readers
#define PROXE_SYS_KEY_RDR_SERIAL                  (10)  // серийный номер считывателя
#define PROXE_SYS_KEY_RDR_TYPE                    (11)  // тип считывателя
#define PROXE_SYS_KEY_RDR_DIRECTION               (12)  // направление прохода назначенное на считыватель
#define PROXE_SYS_KEY_RDR_INPUT                   (13)  // номер входа, назначенного считывателю
#define PROXE_SYS_KEY_RDR_PASS_ALL                (14)  // режим свободного прохода через считыватель
#define PROXE_SYS_KEY_RDR_ID_LENGTH               (15)  // длина кода карты
#define PROXE_SYS_KEY_RDR_CLOSE_MODE              (16)  // выключать реле при открытии двери
#define PROXE_SYS_KEY_RDR_TRIGGER_MODE            (17)  // выключать реле при закрытии двери
#define PROXE_SYS_KEY_RDR_VERIFY_ID_FROM_HOST     (18)  // подтверждение идентификации из мониторинга
// mini reader
#define PROXE_SYS_KEY_RDR_MINI_IDENT_TYPE         (19)  // тип идентификатора
#define PROXE_SYS_KEY_RDR_MINI_SENSOR_TYPE        (20)  // тип сканера
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR           (21)  // точность распознавания
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE (22)  // допустимый угол поворота отпечатка
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED         (23)  // скорость распознавания
#define PROXE_SYS_KEY_RDR_MINI_SENSITIVITY        (24)  // чувствительность сенсора
#define PROXE_SYS_KEY_RDR_MINI_RFID_ENABLED       (25)  // Вкл./выкл. встроенный считыватель карт
// keypad reader
#define PROXE_SYS_KEY_RDR_KEYPAD_IDENT_TYPE       (26)  // тип идентификатора
#define PROXE_SYS_KEY_RDR_KEYPAD_DATA_FORMAT      (27)  // формат кода карты
#define PROXE_SYS_KEY_RDR_KEYPAD_PIN_LENGTH       (28)  // длина пин-кода (4-8)
#define PROXE_SYS_KEY_RDR_KEYPAD_PIN_CONFIRM      (29)  // подтверждение пин-кода
#define PROXE_SYS_KEY_RDR_KEYPAD_PIN_WAIT_TIME    (30)  // время ожидания пин-кода
// other readers: rfid, wiegand rfid etc.
#define PROXE_SYS_KEY_RDR_OTHER_IDENT_TYPE        (31)  // тип идентификатора
// inputs
#define PROXE_SYS_KEY_INPUT_ACTIVE_LEVEL          (32)  // активный уровень
#define PROXE_SYS_KEY_INPUT_EVENT                 (33)  // событие
#define PROXE_SYS_KEY_INPUT_RELAY_NUM             (34)  // номер реле
#define PROXE_SYS_KEY_INPUT_DURATION_TIME         (35)  // таймер
// alarm inputs
#define PROXE_SYS_KEY_ALARM_INPUT_ACTIVE_LEVEL    (36)  // активный уровень
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT           (37)  // событие
#define PROXE_SYS_KEY_ALARM_INPUT_RELAY_NUM       (48)  // номер реле
#define PROXE_SYS_KEY_ALARM_INPUT_DURATION_TIME   (49)  // таймер
// multiaccess
#define PROXE_SYS_KEY_MULTIACCESS_AREA            (38)  // область доступа, маска, номер бита - номер входа считывателя
#define PROXE_SYS_KEY_MULTIACCESS_WAITING_TIME    (39)  // время ожидания
#define PROXE_SYS_KEY_MULTIACCESS_RELAY_NUM       (40)  // номер реле
#define PROXE_SYS_KEY_MULTIACCESS_DURATION_TIME   (41)  // таймер
// gateway
#define PROXE_SYS_KEY_GATEWAY_DOOR_1_AREA         (42)  // с/н считывателя для первой двери
#define PROXE_SYS_KEY_GATEWAY_DOOR_2_AREA         (43)  // с/н считывателя для второй двери
#define PROXE_SYS_KEY_GATEWAY_DOOR_1_SENSOR       (44)  // датчик прохода первой двери
#define PROXE_SYS_KEY_GATEWAY_DOOR_2_SENSOR       (45)  // датчик прохода второй двери
// escort
#define PROXE_SYS_KEY_ESCORT_AREA                 (46)  // область доступа, маска, номер бита - номер входа считывателя
#define PROXE_SYS_KEY_ESCORT_WATING_TIME          (47)  // время ожидания
// next 50


/**
  * Список допустимых значений параметров.
  *
  */
#define PROXE_SYS_KEY_SHELL_BREAK_CTL_OFF          (0)   // контроль вскрытия корпуса отключен
#define PROXE_SYS_KEY_SHELL_BREAK_CTL_ON           (1)   // контроль вскрытия корпуса включен

#define PROXE_SYS_KEY_DOOR_BREAK_CTL_OFF           (0)   // учитывать взлом двери: нет
#define PROXE_SYS_KEY_DOOR_BREAK_CTL_ON            (1)   // учитывать взлом двери: да

#define PROXE_SYS_KEY_FIRE_ALARM_MODE_SENSOR       (0)   // разблокировка при пожарной тревоге согласно датчику
#define PROXE_SYS_KEY_FIRE_ALARM_MODE_ONCE         (1)   // разблокировка при пожарной тревоге однократно

#define PROXE_SYS_KEY_RELAY_BLOCK_FROM_HOST_TIMER  (0)   // режим блокировки из мониторинга: по таймеру
#define PROXE_SYS_KEY_RELAY_BLOCK_FROM_HOST_MANUAL (1)   // режим блокировки из мониторинга: ручной

#define PROXE_SYS_KEY_WOUT_MODE_NONE               (0)   // тип wiegand выхода: не используется
#define PROXE_SYS_KEY_WOUT_MODE_26                 (1)   // тип wiegand выхода: Wiegand-26 (W/P)
#define PROXE_SYS_KEY_WOUT_MODE_32                 (2)   // тип wiegand выхода: Wiegand-32

#define PROXE_SYS_KEY_BYPASS_MODE_OFF              (0)   // режим bypass отключен
#define PROXE_SYS_KEY_BYPASS_MODE_ON               (1)   // режим bypass включен

#define PROXE_SYS_KEY_ACCESS_TYPE_STANDARD         (0)   // режим доступа: стандартный
#define PROXE_SYS_KEY_ACCESS_TYPE_MULTIACCESS      (1)   // режим доступа: мультидоступ
#define PROXE_SYS_KEY_ACCESS_TYPE_GATEWAY          (2)   // режим доступа: шлюз
#define PROXE_SYS_KEY_ACCESS_TYPE_ESCORT           (3)   // режим доступа: сопровождение

#define PROXE_SYS_KEY_MULTIACCESS_RELAY_NUM_NONE   (0)  // номер реле: не назначено
#define PROXE_SYS_KEY_MULTIACCESS_RELAY_NUM_1      (1)  // номер реле: реле №1
#define PROXE_SYS_KEY_MULTIACCESS_RELAY_NUM_2      (2)  // номер реле: реле №2

#define PROXE_SYS_KEY_GATEWAY_DOOR_SENSOR_NONE     (0)  // датчик прохода первой двери: не назначен
#define PROXE_SYS_KEY_GATEWAY_DOOR_SENSOR_1        (1)  // датчик прохода первой двери: вход №1
#define PROXE_SYS_KEY_GATEWAY_DOOR_SENSOR_2        (2)  // датчик прохода первой двери: вход №2
#define PROXE_SYS_KEY_GATEWAY_DOOR_SENSOR_3        (3)  // датчик прохода первой двери: вход №3
#define PROXE_SYS_KEY_GATEWAY_DOOR_SENSOR_4        (4)  // датчик прохода первой двери: вход №4

#define PROXE_SYS_KEY_RDR_TYPE_NONE                (0)  // тип считывателя: нет
#define PROXE_SYS_KEY_RDR_TYPE_BS_MINI             (2)  // тип считывателя: BioSmart Mini
#define PROXE_SYS_KEY_RDR_TYPE_RFID                (3)  // тип считывателя: RFID

#define PROXE_SYS_KEY_RDR_DIRECTION_NONE           (0)  // направление прохода: не назначено
#define PROXE_SYS_KEY_RDR_DIRECTION_IN             (1)  // направление прохода: вход
#define PROXE_SYS_KEY_RDR_DIRECTION_OUT            (2)  // направление прохода: выход

#define PROXE_SYS_KEY_RDR_INPUT_NONE               (0)  // номер входа не назначен
#define PROXE_SYS_KEY_RDR_INPUT_1                  (1)  // номер входа 1
#define PROXE_SYS_KEY_RDR_INPUT_2                  (2)  // номер входа 2
#define PROXE_SYS_KEY_RDR_INPUT_3                  (3)  // номер входа 2
#define PROXE_SYS_KEY_RDR_INPUT_4                  (4)  // номер входа 3

#define PROXE_SYS_KEY_RDR_PASS_ALL_OFF             (0)  // режим свободного прохода через считыватель выключен
#define PROXE_SYS_KEY_RDR_PASS_ALL_ON              (1)  // режим свободного прохода через считыватель включен

#define PROXE_SYS_KEY_RDR_ID_LENGTH_32             (0)  // длина кода карты 32 бита
#define PROXE_SYS_KEY_RDR_ID_LENGTH_24             (1)  // длина кода карты 24 бита

#define PROXE_SYS_KEY_RDR_CLOSE_MODE_STANDARD      (0)  // выключать реле при открытии двери: стандарт
#define PROXE_SYS_KEY_RDR_CLOSE_MODE_OPEN_DOOR     (1)  // выключать реле при открытии двери: при открытии
#define PROXE_SYS_KEY_RDR_CLOSE_MODE_CLOSE_DOOR    (2)  // выключать реле при открытии двери: при закрытии

#define PROXE_SYS_KEY_RDR_TRIGGER_MODE_OFF         (0)  // выключать реле при закрытии двери: нет
#define PROXE_SYS_KEY_RDR_TRIGGER_MODE_ON          (1)  // выключать реле при закрытии двери: да

#define PROXE_SYS_KEY_RDR_MINI_IDENT_TYPE_TEMPL_OR_CARD  (0)  // тип идентификатора Отпечаток или карта
#define PROXE_SYS_KEY_RDR_MINI_IDENT_TYPE_TEMPL_AND_CARD (1)  // тип идентификатора Карта + отпечаток
#define PROXE_SYS_KEY_RDR_MINI_IDENT_TYPE_TEMPL_ON_CARD  (3)  // тип идентификатора Отпечаток или Карта Smart ID

#define PROXE_SYS_KEY_RDR_MINI_SENSOR_TYPE_UNKNOWN (0)  // тип сканера: не определен
#define PROXE_SYS_KEY_RDR_MINI_SENSOR_TYPE_CAP     (1)  // тип сканера: емкостной
#define PROXE_SYS_KEY_RDR_MINI_SENSOR_TYPE_OPT     (2)  // тип сканера: оптический

#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_10000          (0x33)  // точность распознавания 1/10,000
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_100000         (0x34)  // точность распознавания 1/100,000
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_1000000        (0x35)  // точность распознавания 1/1,000,000
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_10000000       (0x36)  // точность распознавания 1/10,000,000
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_100000000      (0x37)  // точность распознавания 1/100,000,000
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_AUTO_NORMAL    (0x50)  // точность распознавания авто нормальный режим
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_AUTO_STRICT    (0x51)  // точность распознавания авто строгий режим
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FAR_AUTO_STRICTEST (0x52)  // точность распознавания авто строжайший режим

#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE_15 (0x31)  // допустимый угол поворота отпечатка 15
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE_30 (0x32)  // допустимый угол поворота отпечатка 30
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE_45 (0x33)  // допустимый угол поворота отпечатка 45
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE_60 (0x34)  // допустимый угол поворота отпечатка 60
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE_75 (0x35)  // допустимый угол поворота отпечатка 75
#define PROXE_SYS_KEY_RDR_MINI_SCAN_FINGER_ROTATE_90 (0x36)  // допустимый угол поворота отпечатка 90

#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_NORMAL      (0x30)  // скорость распознавания: нормальная
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_FAST_MODE_1 (0x31)  // скорость распознавания: быстрый режим 1
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_FAST_MODE_2 (0x32)  // скорость распознавания: быстрый режим 2
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_FAST_MODE_3 (0x33)  // скорость распознавания: быстрый режим 3
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_FAST_MODE_4 (0x34)  // скорость распознавания: быстрый режим 4
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_FAST_MODE_5 (0x35)  // скорость распознавания: быстрый режим 5
#define PROXE_SYS_KEY_RDR_MINI_SCAN_SPEED_AUTO        (0x36)  // скорость распознавания: авто

#define PROXE_SYS_KEY_RDR_MINI_SENSITIVITY_LOW        (0x30)  // чувствительность сенсора: низкая
#define PROXE_SYS_KEY_RDR_MINI_SENSITIVITY_MID        (0x34)  // чувствительность сенсора: средняя
#define PROXE_SYS_KEY_RDR_MINI_SENSITIVITY_HIGH       (0x37)  // чувствительность сенсора: высокая

#define PROXE_SYS_KEY_RDR_MINI_RFID_ENABLED_OFF       (1)  // встроенный считыватель карт выключен
#define PROXE_SYS_KEY_RDR_MINI_RFID_ENABLED_ON        (0)  // встроенный считыватель карт включен

#define PROXE_SYS_KEY_RDR_KEYPAD_IDENT_TYPE_CARD_AND_PIN  (0)  // тип идентификатора Карта + PIN
#define PROXE_SYS_KEY_RDR_KEYPAD_IDENT_TYPE_CARD          (1)  // тип идентификатора Карта
#define PROXE_SYS_KEY_RDR_KEYPAD_IDENT_TYPE_PIN           (2)  // тип идентификатора PIN
#define PROXE_SYS_KEY_RDR_KEYPAD_IDENT_TYPE_TEMPL_ON_CARD (3)  // тип идентификатора Отпечаток или Карта Smart ID

#define PROXE_SYS_KEY_RDR_KEYPAD_DATA_FORMAT_HID   (0)  // формат кода карты: HID
#define PROXE_SYS_KEY_RDR_KEYPAD_DATA_FORMAT_26    (1)  // формат кода карты: Wiegand 26
#define PROXE_SYS_KEY_RDR_KEYPAD_DATA_FORMAT_32    (2)  // формат кода карты: Wiegand 32

#define PROXE_SYS_KEY_RDR_KEYPAD_PIN_CONFIRM_NONE     (0)  // подтверждение пин-кода нет
#define PROXE_SYS_KEY_RDR_KEYPAD_PIN_CONFIRM_ASTERISK (0x0A)  // подтверждение пин-кода '*'
#define PROXE_SYS_KEY_RDR_KEYPAD_PIN_CONFIRM_SHARP    (0x0B)  // подтверждение пин-кода '#'

#define PROXE_SYS_KEY_RDR_OTHER_IDENT_TYPE_TEMPL_OR_CARD (0)  // тип идентификатора Отпечаток или карта
#define PROXE_SYS_KEY_RDR_OTHER_IDENT_TYPE_TEMPL_ON_CARD (1)  // тип идентификатора Отпечаток или Карта Smart ID

#define PROXE_SYS_KEY_INPUT_ACTIVE_LEVEL_LOW       (0)  // активный уровень: низкий
#define PROXE_SYS_KEY_INPUT_ACTIVE_LEVEL_HIGH      (1)  // активный уровень: высокий

#define PROXE_SYS_KEY_INPUT_RELAY_NUM_NONE         (0)  // номер реле: не назначено
#define PROXE_SYS_KEY_INPUT_RELAY_NUM_1            (1)  // номер реле 1
#define PROXE_SYS_KEY_INPUT_RELAY_NUM_2            (2)  // номер реле 2

#define PROXE_SYS_KEY_INPUT_EVENT_NONE             (0)  // событие не назначено
#define PROXE_SYS_KEY_INPUT_EVENT_BUTTON           (1)  // событие кнопка управляющего реле
#define PROXE_SYS_KEY_INPUT_EVENT_PASS_SENSOR      (2)  // событие датчик прохода
#define PROXE_SYS_KEY_INPUT_EVENT_UNBLOCK_SENSOR   (3)  // событие датчик разблокировки
#define PROXE_SYS_KEY_INPUT_EVENT_BREAK_CASE       (4)  // событие датчик вскрытия корпуса
#define PROXE_SYS_KEY_INPUT_EVENT_POWER_SUPPLY     (5)  // событие датчик наличия питания
#define PROXE_SYS_KEY_INPUT_EVENT_FIRE_ALARM       (6)  // событие датчик пожарной тревоги
#define PROXE_SYS_KEY_INPUT_EVENT_BUTTERY_LOW      (7)  // событие датчик разряда батареи

#define PROXE_SYS_KEY_ALARM_INPUT_ACTIVE_LEVEL_LOW       PROXE_SYS_KEY_INPUT_ACTIVE_LEVEL_LOW   // активный уровень: низкий
#define PROXE_SYS_KEY_ALARM_INPUT_ACTIVE_LEVEL_HIGH      PROXE_SYS_KEY_INPUT_ACTIVE_LEVEL_HIGH  // активный уровень: высокий

#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_NONE             PROXE_SYS_KEY_INPUT_EVENT_NONE  // событие не назначено
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_BUTTON           PROXE_SYS_KEY_INPUT_EVENT_BUTTON  // событие кнопка управляющего реле
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_PASS_SENSOR      PROXE_SYS_KEY_INPUT_EVENT_PASS_SENSOR  // событие датчик прохода
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_UNBLOCK_SENSOR   PROXE_SYS_KEY_INPUT_EVENT_UNBLOCK_SENSOR  // событие датчик разблокировки
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_BREAK_CASE       PROXE_SYS_KEY_INPUT_EVENT_BREAK_CASE  // событие датчик вскрытия корпуса
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_POWER_SUPPLY     PROXE_SYS_KEY_INPUT_EVENT_POWER_SUPPLY  // событие датчик наличия питания
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_FIRE_ALARM       PROXE_SYS_KEY_INPUT_EVENT_FIRE_ALARM  // событие датчик пожарной тревоги
#define PROXE_SYS_KEY_ALARM_INPUT_EVENT_BUTTERY_LOW      PROXE_SYS_KEY_INPUT_EVENT_BUTTERY_LOW  // событие датчик разряда батареи

#endif // PROXE_CDEFS_H
