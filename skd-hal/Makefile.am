SUBDIRS = . src

EXTRA_DIST = \
config.json \
vendors-config-base.json \
make-vendors-config.py

skd_halconfdir = $(sysconfdir)/skd_hal
skd_halconf_DATA = vendors-config.json

vendors-config.json:
	./make-vendors-config.py
