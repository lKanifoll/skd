AC_INIT([skd_hal], [0.5])
AC_CONFIG_SRCDIR([src/main.cpp])
AM_INIT_AUTOMAKE([subdir-objects])

AC_DEFINE_UNQUOTED(DHOSTNAME, [`hostname`])

if test $BUILD_NUMBER; then
  AC_DEFINE_UNQUOTED(BUILD_NUMBER, [$BUILD_NUMBER])
fi

AC_PROG_CXX
AC_PROG_CC
AC_CHECK_PROGS(INSTALL, install)

AC_LANG_PUSH([C++])
  AC_CHECK_HEADERS([mosquittopp.h], , [AC_MSG_ERROR([unable to find libmosquittopp headers])])
  AC_CHECK_LIB(mosquittopp, _ZN6mosqpp11mosquittopp6socketEv, , [AC_MSG_ERROR([*** libmosquittopp is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C++])
  AC_CHECK_HEADERS([json/json.h], , [AC_CHECK_HEADERS([jsoncpp/json/json.h], , [AC_MSG_ERROR([unable to find libjsoncpp headers])])])
  AC_CHECK_LIB(jsoncpp, _ZN4Json6ReaderC1Ev, , [AC_MSG_ERROR([*** libjsoncpp is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C++])
  AC_CHECK_HEADERS([boost/asio.hpp], , [AC_MSG_ERROR([unable to find libboost-system headers])])
  AC_CHECK_LIB(boost_system, _ZN5boost6system6throwsE, , [AC_MSG_ERROR([*** libboost_system is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C])
  AC_CHECK_HEADERS([hiredis/hiredis.h], , [AC_MSG_ERROR([unable to find libhiredis headers])])
  AC_CHECK_LIB(hiredis, redisCommand, , [AC_MSG_ERROR([*** libhiredis is missing ***])])
AC_LANG_POP([C])

AC_LANG_PUSH([C])
  AC_CHECK_HEADERS([pthread.h], , [AC_MSG_ERROR([unable to find libpthread headers])])
  AC_CHECK_LIB(pthread, pthread_create, , [AC_MSG_ERROR([*** libpthread is missing ***])])
AC_LANG_POP([C])

AC_CONFIG_FILES([Makefile src/Makefile])
AC_OUTPUT
