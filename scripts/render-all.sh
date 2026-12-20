#!/bin/sh
# Renders every demo asset with Blender. About 75 minutes on an M-series Mac.
set -e
cd "$(dirname "$0")/.."
FLOORS=3 blender -b -P scripts/blender/exterior.py -- public/projects/linden-court/spin 72 1920 1080 48 day all
FLOORS=4 blender -b -P scripts/blender/exterior.py -- public/projects/harbor-view/spin 72 1920 1080 48 dusk all
blender -b -P scripts/blender/interior.py -- public/projects/linden-court/interior 1536 96
