#!/bin/bash
# Snowline MQTT relay — GCE startup script (Debian 12).
# Mosquitto (WebSockets on 127.0.0.1:9001) behind Caddy (HTTPS/WSS on :443, Let's Encrypt).
# The public hostname comes from the instance metadata key "mqtt-host" (e.g. 34-1-2-3.sslip.io).
# Idempotent: safe to run on every boot.
set -euo pipefail
exec > >(tee -a /var/log/snowline-setup.log) 2>&1
echo "=== snowline setup $(date -Is)"

HOST=$(curl -fs -H 'Metadata-Flavor: Google' \
  http://metadata.google.internal/computeMetadata/v1/instance/attributes/mqtt-host)

export DEBIAN_FRONTEND=noninteractive
if ! command -v caddy >/dev/null || ! command -v mosquitto >/dev/null; then
  apt-get update -y
  apt-get install -y mosquitto debian-keyring debian-archive-keyring apt-transport-https curl gnupg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

# --- Mosquitto: loopback only (reachable just through Caddy), Snowline topics only, bounded sizes.
# The plain 1883 listener is required: Debian's mosquitto 2.0.11 exits with "Unable to start any listening
# sockets" when a websockets listener is the only one (fixed upstream in 2.0.12). Also loopback only.
cat > /etc/mosquitto/conf.d/snowline.conf <<'EOF'
per_listener_settings false
listener 1883 127.0.0.1
listener 9001 127.0.0.1
protocol websockets
allow_anonymous true
acl_file /etc/mosquitto/snowline.acl
max_connections 400
# the client never sends more than 16384 bytes (MAX_MESSAGE_BYTES in src/net/Transport.js)
max_packet_size 20000
max_queued_messages 200
max_inflight_messages 40
EOF

cat > /etc/mosquitto/snowline.acl <<'EOF'
# anonymous clients: the game's topic namespace only (TOPIC_PREFIX in src/net/brokers.js)
topic readwrite snowline-q7x4/#
EOF
chown root:mosquitto /etc/mosquitto/snowline.acl
chmod 640 /etc/mosquitto/snowline.acl

# --- Caddy: TLS termination + WebSocket reverse proxy, only for pages of the game.
# Browsers always send the page's Origin on a WebSocket handshake and a page cannot fake it, so this
# keeps every other website off the broker. Allowed: the GitHub Pages site and localhost / 127.0.0.1 on any
# port (local development). A non-browser client can forge Origin: this is not authentication.
# Quoted heredoc (the regexp has $ and backslashes); the hostname is substituted afterwards.
cat > /etc/caddy/Caddyfile <<'EOF'
__HOST__ {
	@game header_regexp Origin `^(https://danidiaztech\.github\.io|http://(localhost|127\.0\.0\.1)(:[0-9]+)?)$`
	handle @game {
		reverse_proxy 127.0.0.1:9001
	}
	handle {
		respond "Forbidden: Snowline broker" 403
	}
	log {
		output file /var/log/caddy/access.log {
			roll_size 10mb
			roll_keep 3
		}
	}
}
EOF
sed -i "s/__HOST__/${HOST}/" /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile

systemctl enable mosquitto caddy
systemctl reset-failed mosquitto caddy || true
systemctl restart mosquitto
systemctl restart caddy
echo "=== done: wss://${HOST}"
