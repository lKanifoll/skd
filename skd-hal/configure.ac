AC_INIT([skd_hal], [0.1])
AC_CONFIG_SRCDIR([src/main.cpp])
AM_INIT_AUTOMAKE([subdir-objects])

AC_PROG_CXX
AC_PROG_CC
AC_CHECK_PROGS(INSTALL, install)

AC_LANG_PUSH([C++])
  AC_CHECK_HEADERS([mosquittopp.h], , [AC_MSG_ERROR([unable to find libmosquittopp headers])])
  AC_CHECK_LIB(mosquittopp, _ZN6mosqpp11mosquittopp6socketEv, , [AC_MSG_ERROR([*** libmosquittopp is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C++])
  AC_CHECK_HEADERS([json/json.h], , [AC_MSG_ERROR([unable to find libjsoncpp headers])])
  AC_CHECK_LIB(jsoncpp, _ZN4Json6ReaderC1Ev, , [AC_MSG_ERROR([*** libjsoncpp is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C])
  AC_CHECK_HEADERS([hiredis/hiredis.h], , [AC_MSG_ERROR([unable to find libhiredis headers])])
  AC_CHECK_LIB(hiredis, redisCommand, , [AC_MSG_ERROR([*** libhiredis is missing ***])])
AC_LANG_POP([C])

AC_CONFIG_FILES([Makefile src/Makefile])
AC_OUTPUT
