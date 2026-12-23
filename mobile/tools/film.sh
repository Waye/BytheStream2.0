#!/bin/bash
# Default: Bach BWV 846, piano by Kimiko Ishizaka (CC0). See README for source.
# Optional arguments: replacement 18s score, then a single tap.
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/docs/media"
work="$PWD/mobile/build/film"
mkdir -p "$out" "$work"
if [[ "${REMIX_ONLY:-0}" != 1 ]]; then
  node mobile/tools/film-assets.cjs
  arch=''
  if [[ "$(file -L "$(pkg-config --variable=libdir cairo)/libcairo.dylib")" == *x86_64* && "$(uname -m)" == arm64 ]]; then
    arch='-arch x86_64'
  fi
  clang++ $arch -std=c++17 -O3 mobile/tools/film.cpp $(pkg-config --libs --cflags cairo) -o "$work/film"
  (cd "$work" && ./film) | ffmpeg -loglevel error -y -f rawvideo -pixel_format bgra -s 1440x810 -framerate 30 -i pipe:0 \
    -an -c:v libx264 -threads 6 -crf 16 -preset veryfast -pix_fmt yuv420p "$work/silent.mp4"
fi
track=mobile/build/release/Site/media/welcome.mp3
[[ -f "$track" ]] || track=mobile/Site/media/welcome.mp3
inputs=(-i "$work/silent.mp4" -i "$track")
filter='[1:a]asplit=2[v1][v2];[v1]atrim=0:8.25,asetpts=PTS-STARTPTS,afade=t=out:st=8.1:d=0.13[a];[v2]atrim=10.69:16.23,asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st=5.27:d=0.25[b];[a][b]concat=n=2:v=0:a=1,adelay=3030:all=1,apad=whole_dur=18[voice]'
filter+=';[voice]aresample=48000,aformat=channel_layouts=stereo,volume=10dB[narration]'
streams='[narration]'
if [[ $# -ge 1 ]]; then
 inputs+=(-i "$1")
 filter+=';[2:a]atrim=0:18,asetpts=PTS-STARTPTS,afade=t=out:st=16.95:d=1.05,volume=0.17[score]'
else
 # Remove the hall lead-in. Ease down before the first spoken line at 3.03 s.
 inputs+=(-i mobile/tools/film/BWV846.ogg)
 filter+=";[2:a]atrim=1.275:19.275,asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=0.08,volume='1.52+2.1*clip((3.04-t)/0.86,0,1)+1.2*clip((t-15.87)/0.75,0,1)':eval=frame,afade=t=out:st=16.52:d=1.08:curve=hsin[score]"
fi
streams+='[score]'
count=2
if [[ $# -ge 2 ]]; then
 inputs+=(-i "$2")
 filter+=';[3:a]atrim=0:0.45,volume=0.36,asplit=5'
 for i in 0 1 2 3 4; do filter+="[p$i]";done
 for i in 3030 5430 7580 9140 13610; do
   filter+=";[p$((count-2))]adelay=$i:all=1[click$i]"
   streams+="[click$i]";count=$((count+1))
 done
fi
filter+=";${streams}amix=inputs=$count:duration=first:normalize=0,alimiter=limit=0.86:level=false:latency=true[mix]"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "$filter" -map 0:v -map '[mix]' -t 18 \
 -c:v copy -c:a aac -b:a 160k -ar 48000 -ac 2 -movflags +faststart "$work/mix.mp4"
cp "$work/mix.mp4" "$out/ByTheStream.mp4"
if [[ ! -f "$out/ByTheStream.gif" || "${REMIX_ONLY:-0}" != 1 ]]; then
 ffmpeg -v error -y -i "$work/silent.mp4" -vf 'fps=10,scale=640:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=166[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle' -loop 0 "$out/ByTheStream.gif"
fi
