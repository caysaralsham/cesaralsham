#!/usr/bin/env bash
# يعالج فيديوهات «جدولة يوتيوب» على الخادم: يضيف الباركود والموسيقى ثم يرفع الناتج إلى إصدار ytq-out
# ويخبر الموقع ليضعه في قائمة النشر اليومي. لا يحتاج أي مفتاح سري: يستعمل github.token فقط.
set -u
. "$(dirname "$0")/job-auth.sh"
API="${YTQ_API:-https://cesar-alcham.com/api/oauth}"
REPO="${GITHUB_REPOSITORY:-caysaralsham/cesaralsham}"
W="$RUNNER_TEMP/enc"; mkdir -p "$W"
END=$(( $(date +%s) + 300*60 ))   # لا يتجاوز 5 ساعات
have_ff=0; done_n=0; fail_n=0
while [ "$(date +%s)" -lt "$END" ]; do
  R=$(job_curl -sS -m 60 --retry 3 -X POST "$API/enc-next" || true)
  ID=$(echo "$R" | jq -r '.item.id // empty' 2>/dev/null)
  [ -z "$ID" ] && { echo "لا يوجد ما ينتظر المعالجة"; break; }
  SRC=$(echo "$R" | jq -r .item.src); OV=$(echo "$R" | jq -r .item.ov); NAME=$(echo "$R" | jq -r .item.name); MUS=$(echo "$R" | jq -r .item.mus)
  echo "== $NAME ($ID)"
  if [ $have_ff = 0 ]; then command -v ffmpeg >/dev/null || { sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg >/dev/null; }; have_ff=1; fi
  rm -f "$W"/*
  fail(){ echo "فشل: $1"; fail_n=$((fail_n+1)); job_curl -sS -m 60 -X POST "$API/enc-done" -H 'content-type: application/json' -d "$(jq -n --arg id "$ID" --arg e "$1" '{id:$id,ok:false,err:$e}')" >/dev/null || true; }
  curl -sSfL -m 1800 --retry 3 -o "$W/in" "$SRC" || { fail "تعذر تنزيل الفيديو"; continue; }
  curl -sSfL -m 120 --retry 3 -o "$W/ov.png" "$OV" || { fail "تعذر تنزيل صورة الباركود"; continue; }
  OUT="$W/$ID-$NAME.mp4"; OUT="${OUT//[^A-Za-z0-9._\/-]/_}"
  D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$W/in" | head -1)
  [ -z "$D" ] && { fail "تعذر قراءة مدة الفيديو"; continue; }
  HASA=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$W/in" | head -1)
  VF='[0:v]scale=iw:ih,setsar=1[b];[b][1:v]overlay=0:0,format=yuv420p[v]'
  # مقاس الباركود يطابق الفيديو بعد تدوير iPhone (ffmpeg يطبّق التدوير تلقائياً)
  if [ "$MUS" != none ] && [ -f "img/music/$MUS.mp3" ]; then
    FO=$(awk -v d="$D" 'BEGIN{f=d/3;if(f>2)f=2;printf "%.2f",f}'); ST=$(awk -v d="$D" -v f="$FO" 'BEGIN{s=d-f;if(s<0)s=0;printf "%.2f",s}')
    M="[2:a]aformat=channel_layouts=stereo,atrim=0:$D,asetpts=N/SR/TB,volume=0.55,afade=t=in:d=0.8,afade=t=out:st=$ST:d=$FO"
    if [ -n "$HASA" ]; then FA="$M[m];[0:a]aformat=channel_layouts=stereo,volume=0.9[o];[o][m]amix=inputs=2:duration=first:normalize=0[a]"; else FA="$M[a]"; fi
    ffmpeg -nostdin -v error -y -i "$W/in" -i "$W/ov.png" -stream_loop -1 -i "img/music/$MUS.mp3" -filter_complex "$VF;$FA" -map '[v]' -map '[a]' -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -t "$D" -movflags +faststart "$OUT" || { fail "فشل ffmpeg"; continue; }
  else
    ffmpeg -nostdin -v error -y -i "$W/in" -i "$W/ov.png" -filter_complex "$VF" -map '[v]' -map '0:a?' -c:v libx264 -preset veryfast -crf 20 -c:a aac -b:a 160k -movflags +faststart "$OUT" || { fail "فشل ffmpeg"; continue; }
  fi
  [ -s "$OUT" ] || { fail "ملف ناتج فارغ"; continue; }
  gh release view ytq-out -R "$REPO" >/dev/null 2>&1 || gh release create ytq-out -R "$REPO" --title "مخرجات جدولة يوتيوب" --notes "ملفات مؤقتة تعالجها الأداة وتنشرها على يوتيوب" >/dev/null 2>&1
  gh release upload ytq-out "$OUT" -R "$REPO" --clobber || { fail "تعذر رفع الناتج إلى GitHub"; continue; }
  URL="https://github.com/$REPO/releases/download/ytq-out/$(basename "$OUT")"
  RES=$(job_curl -sS -m 60 -X POST "$API/enc-done" -H 'content-type: application/json' -d "$(jq -n --arg id "$ID" --arg u "$URL" '{id:$id,ok:true,url:$u}')" || true)
  echo "$RES"; echo "$RES" | jq -e '.ok' >/dev/null 2>&1 && done_n=$((done_n+1)) || fail_n=$((fail_n+1))
done
echo "تمّ: $done_n — فشل: $fail_n"
