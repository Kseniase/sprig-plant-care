#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source ./swift-options.sh
if [[ ! -f ../iPhone/Sprig/Garden/index.html ]]; then
  echo "Run npm --prefix app run ios from the repository root first." >&2
  exit 1
fi
swiftc "${swift_flags[@]}" ../iPhone/Sprig/LocalGarden.swift ../iPhone/Sprig/GardenBridge.swift NativeWebKitTests.swift -o validation/webkit-tests
./validation/webkit-tests
