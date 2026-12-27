#!/usr/bin/env bash
# يحسّن عنوان ووصف ووسوم الفيديوهات المجدولة التي لم تُنشر بعد: يأخذ لقطة من كل فيديو ويرسلها للخادم (Gemini)
# بلا أي مفتاح سري هنا؛ المفتاح عند Cloudflare فقط.
set -u
. "$(dirname "$0")/job-auth.sh"
API="${YTQ_API:-https://cesar-alcham.com/api/oauth}"
W="${RUNNER_TEMP:-/tmp}/rt"; mkdir -p "$W"
END=$(( $(date +%s) + 120*60 )); ok=0; bad=0; fails=0
while [ "$(date +%s)" -lt "$END" ] && [ "$fails" -lt 4 ]; do
  R=$(job_curl -sS -m 60 --retry 2 -X POST "$API/ytq-retitle-next" || true)
  URL=$(echo "$R" | jq -r '.url // empty' 2>/dev/null)
  [ -z "$URL" ] && { echo "لا يوجد ما ينتظر تحسين العنوان"; break; }
  rm -f "$W"/f.jpg "$W"/f.b64
  if ! ffmpeg -nostdin -v error -y -ss 0.8 -i "$URL" -frames:v 1 -vf scale=640:-2 -q:v 5 "$W/f.jpg" 2>/dev/null || [ ! -s "$W/f.jpg" ]; then
    # بديل: تنزيل الملف كاملاً ثم أخذ اللقطة
    curl -sSfL -m 900 --retry 2 -o "$W/v" "$URL" && ffmpeg -nostdin -v error -y -ss 0.8 -i "$W/v" -frames:v 1 -vf scale=640:-2 -q:v 5 "$W/f.jpg" 2>/dev/null
  fi
  [ -s "$W/f.jpg" ] || { echo "تعذر أخذ لقطة: $URL"; bad=$((bad+1)); fails=$((fails+1)); job_curl -sS -m 30 -X POST "$API/ytq-retitle" -H 'content-type: application/json' -d "$(jq -n --arg u "$URL" '{url:$u,img:"x"}')" >/dev/null; sleep 3; continue; }
  base64 -w0 "$W/f.jpg" > "$W/f.b64"
  RES=$(jq -n --arg u "$URL" --rawfile i "$W/f.b64" '{url:$u,img:$i}' | job_curl -sS -m 90 -X POST "$API/ytq-retitle" -H 'content-type: application/json' -d @- || true)
  echo "$RES" | cut -c1-200
  if echo "$RES" | jq -e '.ok' >/dev/null 2>&1; then ok=$((ok+1)); fails=0; else bad=$((bad+1)); fails=$((fails+1)); echo "$RES" | grep -q '"rate"' && sleep 60; fi
  sleep 6
done
echo "حُسّن: $ok — تعذّر: $bad"
