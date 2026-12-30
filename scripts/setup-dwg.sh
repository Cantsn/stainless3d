#!/bin/sh
# Build the standalone GNU LibreDWG CLI. The npm tarball is a mirror of
# https://ftp.gnu.org/gnu/libredwg/libredwg-0.14.tar.xz. Extract only the
# pinned source archive and verify it before running any build scripts.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .cache/bin
root="$PWD"
cd .cache
if [ ! -f libredwg-0.14.tar.xz ]; then
  npm pack --ignore-scripts --silent @customize-agent/cad-native@1.0.3
  tar -xOf customize-agent-cad-native-1.0.3.tgz package/libredwg-0.14.tar.xz > libredwg-0.14.tar.xz
fi
echo "62ebb73b984f865960f20ed26619ea5f8789d5e3fd088fa40a2598384da81275  libredwg-0.14.tar.xz" | sha256sum -c -
tar -xJf libredwg-0.14.tar.xz
cd libredwg-0.14
./configure --disable-shared --enable-static --disable-bindings --disable-docs --disable-python --disable-json --disable-werror --disable-dependency-tracking CFLAGS='-O1 -g0'
make -j "${JOBS:-3}" -C src
make -C programs dxf2dwg
cp programs/dxf2dwg "$root/.cache/bin/"
