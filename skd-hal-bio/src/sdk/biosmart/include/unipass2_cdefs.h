#ifndef UNIPASS2_CDEFS_H
#define UNIPASS2_CDEFS_H

#define UNIPASS2_PRM( param ) ( (param) & 0x7F )
/**
  * создание ключа параметра по серийному номеру считывателя
  */
#define UNIPASS2_RDR_CRT_PRM( serial, param ) ( ((serial) << 8) + (param) )
/**
  * получение номера считывателя из ключа параметра
  */
#define UNIPASS2_RDR_SERIAL( param ) ( (param) >> 8 )


#define UNIPASS2_SYS_KEY_ADDRESS                 (0)
#define UNIPASS2_SYS_KEY_USR_MAX                 (1)
#define UNIPASS2_SYS_KEY_TEMPLATE_MAX            (2)
#define UNIPASS2_SYS_KEY_USER_EXIST              (3)
#define UNIPASS2_SYS_KEY_TEMPLATES_PER_USER_MAX  (4)
#define UNIPASS2_SYS_KEY_PING_LIVE_MAX           (5)

#define UNIPASS2_SYS_KEY_IGNORE_TEMPLATE         (6)
#define UNIPASS2_SYS_KEY_SCAN_TIMEOUT            (7)

#define UNIPASS2_SYS_KEY_RDR_DIRECTION           (8)

#define UNIPASS2_SYS_KEY_WORK_MODEL              (11)

#define UNIPASS2_SYS_KEY_PVS_MATH_OPTION         (12)
#define UNIPASS2_SYS_KEY_SAVE_LOG_IMAGE          (13)
#define UNIPASS2_SYS_KEY_IDENT_MODE              (14)
#define UNIPASS2_SYS_KEY_PROTOCOL_VERSION        (15)

#define UNIPASS2_SYS_KEY_RDR_SERIAL              (16)


#define UNIPASS2_DIAG_KEY_CONNECTION_STATE       (30)

#endif // UNIPASS2_CDEFS_H
