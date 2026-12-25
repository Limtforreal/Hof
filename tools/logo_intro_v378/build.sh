#!/bin/sh
# The logo intro, 4.5 s, 1920x1080 at 60 fps, from nothing but tools/logo_v346/logo.jpg's measures. Needs bpy 5, numpy, cv2, Pillow, ffmpeg.
#   PY=<python with bpy> FONT=<Barlow Condensed SemiBold .ttf> sh build.sh <work folder> <out.mp4>
set -e; cd "$(dirname "$0")"
SPP=16 "${PY:-python3}" scene.py "$1/frames" 0 151 1
python3 sound.py "$1/sound.wav"
python3 comp.py "$1/frames" "$1/sound.wav" "$2"
