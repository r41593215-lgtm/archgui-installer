#!/usr/bin/env bash
# Build Night Linux ISO (Arch-based) with branded boot + installer fixes.
# Run on Arch Linux as root:
#   sudo ./build.sh
set -euo pipefail

cd "$(dirname "$0")"

if [[ $EUID -ne 0 ]]; then
  echo "Run as root: sudo $0" >&2
  exit 1
fi

if ! command -v mkarchiso >/dev/null 2>&1; then
  echo "mkarchiso not found. Install archiso: pacman -S archiso" >&2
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
  echo "No releng profile found in /usr/share/archiso/configs/" >&2
  exit 1
fi

PROFILE="build-profile"
WORK="work"
OUT="out"

rm -rf "$PROFILE" "$WORK" "$OUT"
mkdir -p "$OUT"

echo "==> Copy base profile: $RELENG"
cp -a "$RELENG" "$PROFILE"

echo "==> Apply overlay"
cp -a overlay/. "$PROFILE/"

# Branding: syslinux splash (BIOS boot menu) - clean crescent + "night linux"
mkdir -p "$PROFILE/syslinux"
if [[ -f overlay/branding/syslinux/splash.png ]]; then
  cp -f overlay/branding/syslinux/splash.png "$PROFILE/syslinux/splash.png"
fi
if [[ -f overlay/branding/syslinux/archiso_head.cfg ]]; then
  cp -f overlay/branding/syslinux/archiso_head.cfg "$PROFILE/syslinux/archiso_head.cfg"
fi

# Branding: GRUB theme (UEFI/GRUB menu)
if [[ -d "$PROFILE/grub" ]]; then
  mkdir -p "$PROFILE/grub/themes/nightlinux"
  if [[ -d overlay/branding/grub/themes/nightlinux ]]; then
    cp -a overlay/branding/grub/themes/nightlinux/. "$PROFILE/grub/themes/nightlinux/"
  fi
  for gcfg in "$PROFILE/grub/grub.cfg" "$PROFILE/grub/loopback.cfg"; do
    if [[ -f "$gcfg" ]] && ! grep -q "nightlinux/theme.txt" "$gcfg"; then
      sed -i '1iloadfont unicode\
insmod png\
insmod gfxterm\
set gfxmode=auto\
set gfxpayload=keep\
terminal_output gfxterm\
if [ -f /boot/grub/themes/nightlinux/theme.txt ]; then set theme=/boot/grub/themes/nightlinux/theme.txt; fi\
if [ -f ${prefix}/themes/nightlinux/theme.txt ]; then set theme=${prefix}/themes/nightlinux/theme.txt; fi' "$gcfg" || true
    fi
  done
fi

# Rename boot menu labels to Night Linux
for bootdir in efiboot syslinux grub; do
  if [[ -d "$PROFILE/$bootdir" ]]; then
    find "$PROFILE/$bootdir" -type f -exec sed -i 's/Arch Linux install medium/Night Linux/g; s/Arch Linux/Night Linux/g' {} + 2>/dev/null || true
  fi
done

# DNS for live environment (NetworkManager handles real connection)
rm -f "$PROFILE/airootfs/etc/resolv.conf"
cat > "$PROFILE/airootfs/etc/resolv.conf" <<'EOF'
nameserver 1.1.1.1
nameserver 8.8.8.8
options edns0
EOF

AIROOT="$PROFILE/airootfs"
WANTS="$AIROOT/etc/systemd/system/multi-user.target.wants"
mkdir -p "$WANTS"

# Enable backend + NetworkManager, disable conflicting services
ln -sf /etc/systemd/system/archgui-backend.service "$WANTS/archgui-backend.service"
ln -sf /usr/lib/systemd/system/NetworkManager.service "$WANTS/NetworkManager.service"
ln -sf /usr/lib/systemd/system/getty@.service "$WANTS/getty@tty1.service"
rm -f "$WANTS/iwd.service" "$WANTS/systemd-networkd.service"
ln -sf /dev/null "$AIROOT/etc/systemd/system/iwd.service"
ln -sf /dev/null "$AIROOT/etc/systemd/system/systemd-networkd.service"
ln -sf /dev/null "$AIROOT/etc/systemd/system/systemd-networkd.socket"

chmod 0755 "$AIROOT/usr/local/bin/archgui-server" \
           "$AIROOT/usr/local/bin/archgui-kiosk"

echo "==> Build ISO (20-60 min)"
mkarchiso -v -w "$WORK" -o "$OUT" "$PROFILE"

echo
echo "Done:"
ls -lh "$OUT"/*.iso