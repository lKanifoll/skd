#ifndef BS5M_CDEFS_H
#define BS5M_CDEFS_H

#define BS5M_SYS_KEY_IDENT_TYPE                  (0)
#define BS5M_SYS_KEY_IDENT_MODE                  (1)
#define BS5M_SYS_KEY_DIRECTION                   (2)
#define BS5M_SYS_KEY_VERIFY_FROM_HOST            (3)
#define BS5M_SYS_KEY_SCAN_TYPE                   (4)
#define BS5M_SYS_KEY_SCAN_FAR                    (5)
#define BS5M_SYS_KEY_SCAN_FINGER_ROTATE          (6)
#define BS5M_SYS_KEY_SCAN_SPEED                  (7)
#define BS5M_SYS_KEY_SENSITIVITY                 (8)
#define BS5M_SYS_KEY_RFID_MODE                   (9)
#define BS5M_SYS_KEY_CARD_ID_LENGTH              (10)
#define BS5M_SYS_KEY_CARD_ID_ADDRESS             (11)
#define BS5M_SYS_KEY_CARD_PASSWORD               (12)
#define BS5M_SYS_KEY_PASS_WITHOUT_FINGERS        (13)
#define BS5M_SYS_KEY_CRACK_COUNT                 (14)
#define BS5M_SYS_KEY_CRACK_TIMEOUT               (15)
#define BS5M_SYS_KEY_TAMPER_ON                   (16)
#define BS5M_SYS_KEY_USER_PASSWORD               (17)
#define BS5M_SYS_KEY_WIEGAND_OUT_MODE            (18)
#define BS5M_SYS_KEY_BYPASS_MODE                 (19)
#define BS5M_SYS_KEY_RELE_OUT_TIMEOUT            (20)
#define BS5M_SYS_KEY_RELE_OUT_TRIGGER_MODE       (21)
#define BS5M_SYS_KEY_RELE_OUT_BLOCK_FROM_HOST    (22)
#define BS5M_SYS_KEY_INPUT_MODE                  (23)
#define BS5M_SYS_KEY_BUTTON_RELE                 (24)
#define BS5M_SYS_KEY_BUTTON_RELE_TIMEOUT         (25)
#define BS5M_SYS_KEY_SENSOR_MODE                 (26)
#define BS5M_SYS_KEY_SENSOR_RELE_MODE            (27)
#define BS5M_SYS_KEY_SENSOR_WTC                  (28)
#define BS5M_SYS_KEY_SENSOR_CRACK_DOOR_ON        (29)
#define BS5M_SYS_KEY_VERIFY_FROM_HOST_TIMEOUT    (30)

// Допустимые значения для BS5M_SYS_KEY_IDENT_TYPE
#define BS5M_SYS_KEY_IDENT_TYPE_CARD_OR_FINGER   (0)
#define BS5M_SYS_KEY_IDENT_TYPE_CARD_AND_FINGER  (1)

// Допустимые значения для BS5M_SYS_KEY_WIEGAND_OUT_MODE
#define BS5M_SYS_KEY_WIEGAND_OUT_MODE_NONE       (0)
#define BS5M_SYS_KEY_WIEGAND_OUT_MODE_26         (1)
#define BS5M_SYS_KEY_WIEGAND_OUT_MODE_32         (2)


// Идентификаторы событий (DSDK_IO_EVENT::event)
#define BS5M_EVENT_START                 (1)    // Старт системы
#define BS5M_EVENT_IDENT_OK              (2)    // Идентификация успешна
#define BS5M_EVENT_IDENT_FAILED          (3)    // Идентификация неудачна
#define BS5M_EVENT_WAIT_FINGERPRINT      (4)    // Ожидание отпечатка
#define BS5M_EVENT_WAIT_CARD             (5)    // Ожидание карты
#define BS5M_EVENT_BLOCKED               (6)    // Пользователь заблокирован
#define BS5M_EVENT_SEARCH_FINGERPRINT    (7)    // Ожидание результата идентификации
#define BS5M_EVENT_TIME_SCHEDULE_FAIL    (9)    // Недопуск по временной зоне
#define BS5M_EVENT_HOLIDAY_FAIL          (10)   // Недопуск по празднику
#define BS5M_EVENT_HACK_CASE             (11)   // Взлом корпуса
#define BS5M_EVENT_FREE_EXIT             (12)   // Режим свободного прохода
#define BS5M_EVENT_ANTI_PASS_BACK        (13)   // Недопуск по антипассбэк
#define BS5M_EVENT_HACK_DOOR             (14)   // Взлом двери

// Идентификаторы периферии (DSDK_IO_EVENT::out)
#define BS5M_OUT_RELAY                   (1)  // Бортовое реле
#define BS5M_OUT_LED_GREEN               (2)  // Зеленый светодиод
#define BS5M_OUT_LED_BLUE                (3)  // Синий светодиод
#define BS5M_OUT_LED_RED                 (4)  // Красный светодиод
#define BS5M_OUT_SPEAKER                 (5)  // Звукоизлучатель

#endif // BS5M_CDEFS_H
