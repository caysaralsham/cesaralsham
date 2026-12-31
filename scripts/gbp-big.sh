#!/usr/bin/env bash
# فيديوهات Google Maps الأكبر من 75 ميغا: يصنع نسخة أصغر (مدة 29 ثانية كحد أقصى) ويطلب من الموقع رفعها. الأصل لا يُمس.
set -u
. "$(dirname "$0")/job-auth.sh"
API="${GBP_API:-https://cesar-alcham.com/api/oauth}"
REPO="${GITHUB_REPOSITORY:-caysaralsham/cesaralsham}"
W="$RUNNER_TEMP/big"; mkdir -p "$W"
post(){ job_curl -sS -m 240 -X POST "$API/$1" -H 'content-type: application/json' -d "$2"; }
if [ "${AGAIN:-0}" != 0 ]; then echo "إعادة: $(post "gbp-big-again?n=$AGAIN" '{}')"; sleep 65; fi
bad=0
for _ in $(seq 1 12); do
  R=$(post gbp-big-next '{}') || exit 1
  K=$(echo "$R" | jq -r '.item.k // empty'); URL=$(echo "$R" | jq -r '.item.url // empty')
  [ -z "$K" ] && { echo "$R" | jq -e .ok >/dev/null || { echo "$R"; exit 1; }; echo "لا يوجد ما ينتظر"; break; }
  command -v ffmpeg >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg >/dev/null; }
  rm -f "$W"/*; OUT="$W/gm-$(echo "$K" | md5sum | cut -c1-16).mp4"
  fail(){ echo "فشل: $1"; bad=1; post gbp-big-done "$(jq -n --arg k "$K" --arg e "$1" '{k:$k,ok:false,err:$e}')" >/dev/null || true; }
  curl -sSfL -m 900 --retry 3 -o "$W/in" "$URL" || { fail "تعذر تنزيل الفيديو"; continue; }
  D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$W/in" | head -1); [ -z "$D" ] && { fail "تعذر قراءة الفيديو"; continue; }
  T=$(awk -v d="$D" 'BEGIN{print (d>30)?29:d}')
  # أقصر ضلع 1080، وسقف 12 ميغابت/ثانية: 29 ثانية لا تتجاوز 45 ميغا تقريباً
  ffmpeg -nostdin -v error -y -i "$W/in" -t "$T" -map 0:v:0 -map '0:a:0?' \
    -vf "scale='if(gt(iw,ih),-2,min(1080,iw))':'if(gt(iw,ih),min(1080,ih),-2)',setsar=1,format=yuv420p" \
    -c:v libx264 -preset medium -crf 20 -maxrate 12M -bufsize 24M -c:a aac -b:a 160k -movflags +faststart "$OUT" || { fail "فشل ffmpeg"; continue; }
  N=$(stat -c %s "$OUT"); echo "$(stat -c %s "$W/in") ← $N بايت، المدة $T ثانية"
  { [ "$N" -gt 100000 ] && [ "$N" -lt 74000000 ]; } || { fail "حجم الناتج غير مقبول"; continue; }
  gh release upload ytq-out "$OUT" -R "$REPO" --clobber || { fail "تعذر رفع الناتج"; continue; }
  F=$(basename "$OUT"); RES=$(post gbp-big-done "$(jq -n --arg k "$K" --arg u "https://github.com/$REPO/releases/download/ytq-out/$F" '{k:$k,ok:true,url:$u}')"); echo "$RES"
  echo "$RES" | jq -e .ok >/dev/null || bad=1
  gh release delete-asset ytq-out "$F" -R "$REPO" -y || true   # ملف مؤقت صنعته هذه المهمة
  sleep 65   # قائمة KV تتأخر حتى دقيقة
done
exit $bad
