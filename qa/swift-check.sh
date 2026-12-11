#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source ./swift-options.sh
swiftc -frontend -parse "${swift_flags[@]}" ../iPhone/Sprig/*.swift
swiftc "${swift_flags[@]}" ../iPhone/Sprig/LocalGarden.swift ../iPhone/Sprig/CheckIns.swift NativeTests.swift -o validation/native-tests
./validation/native-tests
