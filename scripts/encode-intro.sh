#!/bin/sh
# Run from repo root. The four Blender sequences each have 60 frames.
set -eu
root=${1:-/tmp/goa}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for scene in 0 1 2 3; do
  for frame in $(seq 0 59); do
    name=$(printf '%d-%02d.png' "$scene" "$frame")
    test -s "$root/$name"
    ln -s "$(realpath "$root/$name")" "$tmp/$(printf '%03d.png' $((scene*60+frame)))"
  done
done
filter='format=yuv420p,hqdn3d=11:8:12:9,gblur=sigma=0.66,scale=640:576:flags=lanczos,eq=saturation=1.045'
ffmpeg -loglevel error -y -framerate 30 -i "$tmp/%03d.png" -vf "$filter" -c:v libx264 -crf 27 -preset slow -tune animation -g 60 -sc_threshold 0 -pix_fmt yuv420p -an -movflags +faststart "$tmp"/intro.mp4
# Lightweight fallback for devices that block autoplay or request reduced motion.
ffmpeg -loglevel error -y -i "$tmp"/intro.mp4 -vf "select='eq(mod(n,60),26)',scale=540:486,tile=2x2" -frames:v 1 -quality 82 dist/intro.webp
for scene in 0 1 2 3; do
  ffmpeg -loglevel error -y -ss "$((2*scene))" -i "$tmp"/intro.mp4 -frames:v 60 -c copy -movflags +faststart "dist/intro-$scene.mp4"
done
