#ifndef PVWTC_CDEFS_H
#define PVWTC_CDEFS_H

#define IO_ACTION_IDENTIFY_SUCCESS         ( 1 )  // успешная идентификация по ладони
#define IO_ACTION_IDENTIFY_FAILED          ( 2 )  // неудачная идентификация по ладони
#define IO_ACTION_IDENTIFY_IMAGE           ( 3 )  // захват изображения, формирование шаблона по ладони
#define IO_ACTION_IDENTIFY_START           ( 4 )  // начало идентификации по ладони
#define IO_ACTION_SCANNER_CONN_ERROR       ( 5 )  // ошибка связи со сканером вен ладони
#define IO_ACTION_ALARM_PALM               ( 6 )  // идентификация по тревожной ладони
#define IO_ACTION_IDENTIFY_WIEGAND_SUCCESS ( 10 ) // успешная идентификация по wiegant входу
#define IO_ACTION_IDENTIFY_WIEGAND_FAILED  ( 11 ) // неудачная идентификация по wiegant входу
#define IO_ACTION_HAS_WIEGAND_ID           ( 12 ) // есть ID с wiegant входа
#define IO_ACTION_USER_LOCK                ( 20 ) // блокировка студией
#define IO_ACTION_USER_SCHEDULE_LOCK       ( 21 ) // блокировка временным режимом
#define IO_ACTION_USER_HOLIDAY_LOCK        ( 22 ) // блокировка праздником
#define IO_ACTION_CTRL_INPUT_01            ( 40 ) // контроль входа PWVTC (переход 0->1)
#define IO_ACTION_CTRL_INPUT_10            ( 41 ) // контроль входа PWVTC (переход 1->0)
#define IO_ACTION_CTRL_RELE_01             ( 42 ) // контроль реле PVWTC (переход 0->1)
#define IO_ACTION_CTRL_RELE_10             ( 43 ) // контроль реле PVWTC (переход 1->0)
#define IO_ACTION_CTRL_TAMPER_01           ( 44 ) // контроль тампера PVWTC (переход 0->1)
#define IO_ACTION_CTRL_TAMPER_10           ( 45 ) // контроль тампера PVWTC (переход 1->0)
#define IO_ACTION_CTRL_WALL_01             ( 46 ) // контроль датчика отрыва PVWTC от стены (переход 0->1)
#define IO_ACTION_CTRL_WALL_10             ( 47 ) // контроль датчика отрыва PVWTC от стены (переход 1->0)
#define IO_ACTION_CTRL_BUR_INPUT_0_01      ( 50 ) // контроль БУР входа 0 (переход 0->1)
#define IO_ACTION_CTRL_BUR_INPUT_0_10      ( 51 ) // контроль БУР входа 0 (переход 1->0)
#define IO_ACTION_CTRL_BUR_INPUT_1_01      ( 52 ) // контроль БУР входа 1 (переход 0->1)
#define IO_ACTION_CTRL_BUR_INPUT_1_10      ( 53 ) // контроль БУР входа 1 (переход 1->0)
#define IO_ACTION_CTRL_BUR_INPUT_2_01      ( 54 ) // контроль БУР входа 2 (переход 0->1)
#define IO_ACTION_CTRL_BUR_INPUT_2_10      ( 55 ) // контроль БУР входа 2 (переход 1->0)
#define IO_ACTION_CTRL_BUR_INPUT_3_01      ( 56 ) // контроль БУР входа 3 (переход 0->1)
#define IO_ACTION_CTRL_BUR_INPUT_3_10      ( 57 ) // контроль БУР входа 3 (переход 1->0)
#define IO_ACTION_CTRL_BUR_RELE_0_01       ( 58 ) // контроль БУР реле 0 (переход 0->1)
#define IO_ACTION_CTRL_BUR_RELE_0_10       ( 59 ) // контроль БУР реле 0 (переход 1->0)
#define IO_ACTION_CTRL_BUR_RELE_1_01       ( 60 ) // контроль БУР реле 1 (переход 0->1)
#define IO_ACTION_CTRL_BUR_RELE_1_10       ( 61 ) // контроль БУР реле 1 (переход 1->0)

#define PVWTC_OUT_UNKNOWN     ( 0 )
#define PVWTC_OUT_RELAY       ( 1 )
#define PVWTC_OUT_SPEAKER     ( 2 )
#define PVWTC_OUT_PASS_0      ( 3 ) // датчик прохода 0
#define PVWTC_OUT_PASS_1      ( 4 ) // датчик прохода 1
#define PVWTC_OUT_RELAY_1_BUR ( 5 )
#define PVWTC_OUT_RELAY_2_BUR ( 6 )

#endif // PVWTC_CDEFS_H

