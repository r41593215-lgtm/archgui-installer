# Автозапуск графического установщика на первой консоли (bash fallback).
if [ -z "${DISPLAY:-}" ] && [ "$(tty)" = "/dev/tty1" ]; then
  systemctl start archgui-backend.service || true
  exec xinit /usr/local/bin/archgui-kiosk -- :0 vt1 -nolisten tcp -ac
fi
