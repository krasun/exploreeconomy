#!/bin/sh
# Post + encode: cross-fade the Playful skin switch (frames 660–677 blend from frame 659), then encode
# a 1080p H.264 for social and a 4K master. Run after `node capture.mjs`.
set -e
cd "$(dirname "$0")"
rm -rf post && mkdir -p post out
for f in frames/f_*.png; do ln -s "../$f" "post/$(basename "$f")"; done
SWITCH=660; N=18
i=0
while [ $i -lt $N ]; do
  n=$((SWITCH + i))
  a=$(awk -v t="$(( i + 1 ))" -v n="$N" 'BEGIN { x = t / n; print (x < .5 ? 4*x*x*x : 1 - (-2*x+2)^3/2) }')
  dst="post/f_$(printf %04d $n).png"; rm "$dst"
  ffmpeg -y -loglevel error -i "frames/f_$(printf %04d $n).png" -i "frames/f_$(printf %04d $((SWITCH - 1))).png" \
    -filter_complex "[0][1]blend=all_mode=normal:all_opacity=$a" "$dst"
  i=$((i + 1))
done
ffmpeg -y -loglevel error -framerate 60 -i post/f_%04d.png -vf "scale=1920:1080:flags=lanczos,format=yuv420p" \
  -c:v libx264 -preset slow -crf 14 -profile:v high -movflags +faststart out/israel-social-1080p.mp4
ffmpeg -y -loglevel error -framerate 60 -i post/f_%04d.png -vf "format=yuv420p" \
  -c:v libx264 -preset slow -crf 16 -profile:v high -movflags +faststart out/israel-social-4k.mp4
ls -lh out
