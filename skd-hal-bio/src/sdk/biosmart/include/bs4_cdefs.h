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

// Идентификаторы периферии (DSDK_IO_EVENT::out)
#define BS4_OUT_LED_RED                (1)  // Красный светодиод
#define BS4_OUT_LED_GREEN              (2)  // Зеленый светодиод
#define BS4_OUT_LED_BLUE               (3)  // Синий светодиод
#define BS4_OUT_RELAY_1_BUR            (4)  // Реле №1 БУР
#define BS4_OUT_SPEAKER                (5)  // Звукоизлучатель
#define BS4_OUT_RELAY_2_BUR            (6)  // Реле №2 БУР
#define BS4_OUT_OPTORELAY              (7)  // Бортовое оптореле

#endif // BS4_CDEFS_H
