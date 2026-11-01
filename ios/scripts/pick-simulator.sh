#!/bin/sh
# Prints the UDID of an available iPhone simulator on the newest iOS, creating
# one when the machine has none. CI runner images differ in which simulators
# they ship, so the workflow asks this script instead of naming a device.
set -eu

newest_ios_runtime() {
  xcrun simctl list runtimes available -j | python3 -c "
import json, sys
ios = [r for r in json.load(sys.stdin)['runtimes'] if r['platform'] == 'iOS']
print(ios[-1]['identifier'] if ios else '')"
}

UDID=$(xcrun simctl list devices available -j | python3 -c "
import json, sys
devices = json.load(sys.stdin)['devices']
ios = sorted((k for k in devices if '.iOS-' in k), key=lambda k: [int(p) for p in k.rsplit('.iOS-', 1)[1].split('-')], reverse=True)
print(next((d['udid'] for k in ios for d in devices[k] if d['name'].startswith('iPhone')), ''))")

if [ -z "$UDID" ]; then
  RUNTIME=$(newest_ios_runtime)
  if [ -z "$RUNTIME" ]; then
    xcodebuild -downloadPlatform iOS >&2
    RUNTIME=$(newest_ios_runtime)
  fi
  UDID=$(xcrun simctl create ci-iphone com.apple.CoreSimulator.SimDeviceType.iPhone-16 "$RUNTIME")
fi

echo "$UDID"
