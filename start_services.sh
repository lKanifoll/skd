#!/bin/bash
cd skd-node
pm2 start
cd ../skd-dispatcher
pm2 start
cd ../skd-executor
pm2 start
