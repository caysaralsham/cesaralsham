# job_curl: مثل curl، ويرفق هوية مهمة GitHub الحالية (يلزم في المهمة: permissions → id-token: write).
# نطلب هوية جديدة لكل طلب لأن صلاحيتها دقائق قليلة.
job_curl(){
  local t out rc
  t=$(curl -sS -m 30 --retry 3 -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=https://cesar-alcham.com" | jq -r '.value // empty')
  out=$(curl -H "Authorization: Bearer $t" "$@"); rc=$?
  printf '%s' "$out"
  # رفض الهوية يجب أن يظهر في سجل المهمة، لا أن يبدو كأنه «لا يوجد عمل»
  case "$out" in *'"error":"login"'*) echo "::error::رفض الموقع هوية المهمة" >&2; return 22 ;; esac
  return $rc
}
