AC_INIT([skd_hal_bio], [1.0])
AC_CANONICAL_TARGET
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
  AC_CHECK_LIB(mosquittopp, __bss_start, , [AC_MSG_ERROR([*** libmosquittopp is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C++])
  AC_CHECK_HEADERS([json/json.h], , [AC_CHECK_HEADERS([jsoncpp/json/json.h], , [AC_MSG_ERROR([unable to find libjsoncpp headers])])])
  AC_CHECK_LIB(jsoncpp, __bss_start, , [AC_MSG_ERROR([*** libjsoncpp is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C++])
  AC_CHECK_LIB(boost_system, __bss_start, , [AC_MSG_ERROR([*** libboost_system is missing ***])])
AC_LANG_POP([C++])

AC_LANG_PUSH([C])
  AC_CHECK_HEADERS([hiredis/hiredis.h], , [AC_MSG_ERROR([unable to find libhiredis headers])])
  AC_CHECK_LIB(hiredis, redisCommand, , [AC_MSG_ERROR([*** libhiredis is missing ***])])
AC_LANG_POP([C])

AC_LANG_PUSH([C])
  AC_CHECK_HEADERS([pthread.h], , [AC_MSG_ERROR([unable to find libpthread headers])])
  AC_CHECK_LIB(pthread, pthread_create, , [AC_MSG_ERROR([*** libpthread is missing ***])])
AC_LANG_POP([C])

CFLAGS="$CFLAGS -I`pwd`/src/sdk/biosmart/include"
CXXFLAGS="$CXXFLAGS -I`pwd`/src/sdk/biosmart/include"
AS_CASE([$target_os],
  [linux*],
  [
    AS_CASE([$target_cpu],
      [x86_64],
      [
          LDFLAGS="$LDFLAGS -L`pwd`/src/sdk/biosmart/lib/ubuntu18/x64"
      ],
      [armv7l],
      [
          LDFLAGS="$LDFLAGS -L`pwd`/src/sdk/biosmart/lib/arm/armv7hf"
      ],
      [AC_MSG_ERROR([*** Invalid cpu type ***])])
  ],
  [AC_MSG_ERROR([*** Invalid os type ***])])

AC_LANG_PUSH([C])
  AC_CHECK_HEADERS([devicesdk_global.h], , [AC_MSG_ERROR([unable to find libdevicesdk headers])])
  AC_CHECK_LIB(protobuf, __bss_start, , [AC_MSG_ERROR([*** libprotobuf is missing ***])])
  AC_CHECK_LIB(devicesdk5, __bss_start, , [AC_MSG_ERROR([*** libdevicesdk5 is missing ***])])
AC_LANG_POP([C])

AC_CONFIG_FILES([Makefile src/Makefile])
AC_OUTPUT
