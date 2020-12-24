#!/bin/sh -e

touch README AUTHORS NEWS
autoreconf --force --install --symlink
./configure
