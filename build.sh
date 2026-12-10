#!/usr/bin/env bash
# Сборка ISO с графическим установщиком Arch Linux.
# Запускать на Arch Linux (или в контейнере archlinux) от root:
#   sudo ./build.sh
set -euo pipefail

cd "$(dirname "$0")"

if [[ $EUID -ne 0 ]]; then
  echo "Запусти от root: sudo $0" >&2
  exit 1
fi

if ! command -v mkarchiso >/dev/null 2>&1; then
  echo "Не найден mkarchiso. Установи пакет archiso: pacman -S archiso" >&2
  exit 1
fi

RELENG=""
for candidate in /usr/share/archiso/configs/releng /usr/share/archiso/configs/baseline; do
  if [[ -d "$candidate" ]]; then
    RELENG="$candidate"
    break
  fi
done
if [[ -z "$RELENG" ]]; then
  echo "Не найден профиль releng в /usr/share/archiso/configs/" >&2
  exit 1
fi

PROFILE="build-profile"
WORK="work"
OUT="out"

rm -rf "$PROFILE" "$WORK" "$OUT"
mkdir -p "$OUT"

echo "==> Копирую базовый профиль: $RELENG"
cp -a "$RELENG" "$PROFILE"

echo "==> Накладываю оверлей установщика"
cp -a overlay/. "$PROFILE/"

# Переименовываем пункты меню загрузки live-ISO в Night Linux.
for bootdir in efiboot syslinux grub; do
  if [[ -d "$PROFILE/$bootdir" ]]; then
    find "$PROFILE/$bootdir" -type f -exec sed -i 's/Arch Linux install medium/Night Linux/g; s/Arch Linux/Night Linux/g' {} + 2>/dev/null || true
  fi
done

# /etc/resolv.conf в releng — симлинк на systemd-resolved. Для NetworkManager
# делаем обычный файл, иначе DNS может не работать до установки.
rm -f "$PROFILE/airootfs/etc/resolv.conf"
cat > "$PROFILE/airootfs/etc/resolv.conf" <<'EOF'
nameserver 1.1.1.1
nameserver 8.8.8.8
options edns0
EOF

AIROOT="$PROFILE/airootfs"
WANTS="$AIROOT/etc/systemd/system/multi-user.target.wants"
mkdir -p "$WANTS"

# Включаем наш backend и NetworkManager, отключаем networkd/iwd, чтобы не
# было двух менеджеров сети одновременно.
ln -sf /etc/systemd/system/archgui-backend.service "$WANTS/archgui-backend.service"
ln -sf /usr/lib/systemd/system/NetworkManager.service "$WANTS/NetworkManager.service"
ln -sf /usr/lib/systemd/system/getty@.service "$WANTS/getty@tty1.service"
rm -f "$WANTS/iwd.service" "$WANTS/systemd-networkd.service"
ln -sf /dev/null "$AIROOT/etc/systemd/system/iwd.service"
ln -sf /dev/null "$AIROOT/etc/systemd/system/systemd-networkd.service"
ln -sf /dev/null "$AIROOT/etc/systemd/system/systemd-networkd.socket"

chmod 0755 "$AIROOT/usr/local/bin/archgui-server" \
           "$AIROOT/usr/local/bin/archgui-kiosk"

echo "==> Собираю ISO (это долго: 20-60 минут)"
mkarchiso -v -w "$WORK" -o "$OUT" "$PROFILE"

echo
echo "Готово:"
ls -lh "$OUT"/*.iso
