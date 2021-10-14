#!/bin/bash -e
#
# The script runs an nginx reverse proxy for merging a local web app and a destination backend
#
function err_usage() {
    echo "usage: $0 WEBAPP SERVER [LOCAL_PORT]"
    echo "  WEBAPP      - web application address"
    echo "  SERVER      - REST API server address"
    echo "  LISTEN_PORT - local listen port (default: 9966)"
    echo "  "
    echo "example: $0 localhost:9000 172.16.28.139"
    exit 1
}

WEBAPP=$1
SERVER=$2
LISTEN_PORT=$3

[ -z $WEBAPP ] && err_usage
[ -z $SERVER ] && err_usage
[ -z $LISTEN_PORT ] && LISTEN_PORT=9966

cat << EOF > /tmp/docker_nginx.conf
server {
    listen ${LISTEN_PORT};

    proxy_buffering off;
    proxy_cache off;

    location /api/v1/ {
        proxy_pass https://${SERVER}/api/v1/;
    }
    location /sse/ {
        proxy_pass https://${SERVER}/sse/;

        proxy_set_header Connection '';
        proxy_http_version 1.1;
        chunked_transfer_encoding off;
    }
    location / {
        proxy_pass https://${WEBAPP}/;
    }
}
EOF

sudo docker run --name nginx --rm -v /tmp/docker_nginx.conf:/etc/nginx/conf.d/default.conf --network host nginx
