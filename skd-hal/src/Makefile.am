bin_PROGRAMS = skd_hal

AM_CXXFLAGS = \
  $(all_includes) \
  -std=c++11 \
  -DDHOSTNAME=`hostname`

skd_hal_SOURCES = \
  main.cpp \
  advanced/entry_point.hpp \
  runtime/task_config.cpp runtime/task_config.h \
  serial_port.hpp \
  osdp_mediaaccess.hpp \
  osdp_common.cpp osdp_common.h

skd_hal_LDADD =
