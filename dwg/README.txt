GNU LibreDWG dxf2dwg 0.14
Copyright Free Software Foundation, Inc. and LibreDWG contributors.
License: GNU General Public License v3 or later. See COPYING.txt.
This program comes without any warranty.

This directory provides the standalone dxf2dwg command compiled for WASI,
the complete upstream source archive and the build configuration.
Source: https://ftp.gnu.org/gnu/libredwg/libredwg-0.14.tar.xz

To reproduce the build on Linux with Zig 0.14.1 and GNU Make, from here:
  echo "62ebb73b984f865960f20ed26619ea5f8789d5e3fd088fa40a2598384da81275  libredwg-0.14.tar.xz" | sha256sum -c -
  tar -xJf libredwg-0.14.tar.xz
  cp config.h libredwg-0.14/src/config.h
  cp Makefile libredwg-0.14/
  make -C libredwg-0.14 -j4 dxf2dwg.wasm
  cp libredwg-0.14/dxf2dwg.wasm .

The host uses @bjorn3/browser_wasi_shim (MIT license in WASI-LICENSE.txt).
The converter runs in an isolated worker with an in-memory filesystem.
