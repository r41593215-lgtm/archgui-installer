#!/usr/bin/env bash
# shellcheck disable=SC2034
iso_name="archgui"
iso_label="ARCHGUI_$(date --date="@${SOURCE_DATE_EPOCH:-$(date +%s)}" +%Y%m)"
iso_publisher="Arch GUI Installer"
iso_application="Arch Linux Graphical Installer"
iso_version="$(date --date="@${SOURCE_DATE_EPOCH:-$(date +%s)}" +%Y.%m.%d)"
install_dir="arch"
buildmodes=('iso')
bootmodes=('bios.syslinux'
           'uefi.systemd-boot')
pacman_conf="pacman.conf"
airootfs_image_type="squashfs"
airootfs_image_tool_options=('-comp' 'zstd' '-Xcompression-level' '1' '-b' '1M')
bootstrap_tarball_compression=('zstd' '-c' '-T0' '--auto-threads=logical' '--long' '-19')
file_permissions=(
  ["/etc/shadow"]="0:0:400"
  ["/root"]="0:0:750"
  ["/root/.zprofile"]="0:0:644"
  ["/usr/local/bin/archgui-server"]="0:0:755"
  ["/usr/local/bin/archgui-kiosk"]="0:0:755"
)
