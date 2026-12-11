# Shared by the two local macOS checks. Never modify the toolchain.
mkdir -p validation
swift_flags=(-swift-version 5 -module-cache-path "$PWD/validation/modules")
module_map=/Library/Developer/CommandLineTools/usr/include/swift/module.modulemap
# Some standalone Apple command-line tool installs include duplicate SwiftBridging
# module maps. Hide only the redundant one inside this invocation's file overlay.
if [[ "$(xcode-select -p)" == "/Library/Developer/CommandLineTools" && -f "$module_map" && -f "$(dirname "$module_map")/bridging.modulemap" ]]; then
  : > validation/empty.modulemap
  node - "$module_map" <<'JS'
const fs = require('node:fs')
fs.writeFileSync('validation/overlay.json', JSON.stringify({
  version: 0,
  roots: [{type:'file', name:process.argv[2], 'external-contents':process.cwd()+'/validation/empty.modulemap'}],
}))
JS
  swift_flags+=(-vfsoverlay "$PWD/validation/overlay.json" -Xcc -ivfsoverlay -Xcc "$PWD/validation/overlay.json")
fi
