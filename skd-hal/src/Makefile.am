bin_PROGRAMS = \
  skd_hal \
  skd_test1

AM_CXXFLAGS = \
  $(all_includes) \
  -std=c++11

skd_hal_SOURCES = \
  main.cpp \
  advanced/entry_point.hpp \
  runtime/task_config.cpp runtime/task_config.h \
  serial_port.hpp \
  osdp_link.hpp \
  osdp_transport.hpp \
  osdp_command.hpp \
  osdp_application.hpp \
  osdp_service.hpp \
  osdp_common.cpp osdp_common.h \
  osdp_packet.hpp \
  mqtt_client.hpp \
  wiegand.cpp wiegand.h \
  hw_enumerator.hpp \
  vendors.cpp vendors.h \
  commands/template.hpp \
  commands/mkd_firmware_upgrade.hpp

skd_test1_SOURCES = \
  test1.cpp \
  advanced/entry_point.hpp \
  runtime/task_config.cpp runtime/task_config.h \
  serial_port.hpp \
  osdp_link.hpp \
  osdp_transport.hpp \
  osdp_command.hpp \
  osdp_application.hpp \
  osdp_service.hpp \
  osdp_common.cpp osdp_common.h \
  osdp_packet.hpp \
  mqtt_client.hpp \
  wiegand.cpp wiegand.h \
  hw_enumerator.hpp \
  vendors.cpp vendors.h \
  commands/template.hpp \
  commands/mkd_firmware_upgrade.hpp
