#!/usr/bin/env bash
# End-to-end checks for the phase 3 features. The API must run on 127.0.0.1:4000.
set -u
B=http://127.0.0.1:4000/api
T=.test-tmp
mkdir -p "$T"
J=$T/cust.txt
A=$T/admin.txt
rm -f "$J" "$A"
PASS=0
FAIL=0

check() { # name, expected, actual
  if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS  $1";
  else FAIL=$((FAIL+1)); echo "FAIL  $1 (want $2, got $3)"; fi
}

csrf() { grep nm_csrf "$1" | awk '{print $7}' | tail -1; }
login() { # jar email pass
  curl -s -c "$1" "$B/auth/csrf" > /dev/null
  curl -s -b "$1" -c "$1" -H "content-type: application/json" -H "x-csrf-token: $(csrf "$1")" \
    -d "{\"identifier\":\"$2\",\"password\":\"$3\"}" "$B/auth/login" > /dev/null
}
code() { curl -s -o /dev/null -w "%{http_code}" "$@"; }

login "$J" customer@novamart.example Customer@12345
login "$A" admin@novamart.example Admin@12345
CJ=$(csrf "$J"); CA=$(csrf "$A")

get() { curl -s -b "$J" "$B$1"; }
post() { curl -s -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $CJ" -d "$2" "$B$1"; }

echo "== recommendations =="
check "bundles exist" "true" "$(curl -s "$B/bundles" | python -c 'import sys,json;print(str(len(json.load(sys.stdin)["bundles"])>0).lower())')"
N=$(get /recommendations/similar/$(curl -s "$B/products?limit=1" | python -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["slug"])') | python -c 'import sys,json;d=json.load(sys.stdin);print(len(d["items"]))')
check "similar products > 0" "true" "$([ "${N:-0}" -gt 0 ] && echo true || echo false)"
N=$(get /recommendations/frequently-bought/$(curl -s "$B/products?limit=1" | python -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["slug"])') | python -c 'import sys,json;d=json.load(sys.stdin);print(len(d["items"]))')
check "frequently bought > 0" "true" "$([ "${N:-0}" -gt 0 ] && echo true || echo false)"
B2=$(get /recommendations/for-you | python -c 'import sys,json;d=json.load(sys.stdin);print(len(d["items"]))')
check "for-you returns items" "true" "$([ "${B2:-0}" -gt 0 ] && echo true || echo false)"

echo "== search =="
SUG=$(curl -s "$B/search/suggest?q=hedphones" | python -c 'import sys,json;d=json.load(sys.stdin);print(d.get("corrected") or "")')
check "typo corrected to headphones" "headphones" "$SUG"
curl -s -H "x-session-id: test-session" "$B/products?q=watch&limit=3" > /dev/null
POP=$(curl -s "$B/search/popular" | python -c 'import sys,json;d=json.load(sys.stdin);print(",".join(t["term"] for t in d["terms"]))')
check "search history recorded" "watch" "$POP"
HS=$(curl -s -H "x-session-id: test-session" "$B/search/history" | python -c 'import sys,json;d=json.load(sys.stdin);print(d["history"][0]["term"])')
check "history endpoint returns term" "watch" "$HS"

echo "== loyalty =="
LB=$(get /loyalty | python -c 'import sys,json;print(json.load(sys.stdin)["balance"])')
check "balance is a number" "true" "$(python -c "print(str(float('$LB')>=0).lower())" 2>/dev/null || echo false)"
check "too many points refused" "422" "$(code -b "$J" -H "content-type: application/json" -H "x-csrf-token: $CJ" -d '{"items":[{"productId":"'"$(curl -s "$B/products?limit=1" | python -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["id"])')"'","quantity":1}],"address":{"fullName":"Ananya Rao","phone":"9812345678","pinCode":"560001","house":"1","street":"MG Road","city":"Bengaluru","state":"Karnataka"},"paymentMethod":"cod","usePoints":99999}' "$B/orders")"

echo "== wishlists =="
LID=$(post /wishlists '{"name":"Test list"}' | python -c 'import sys,json;print(json.load(sys.stdin)["list"]["id"])')
check "create list" "true" "$([ -n "$LID" ] && echo true || echo false)"
PID=$(curl -s "$B/products?limit=1" | python -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["id"])')
check "add item" "201" "$(code -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $CJ" -d "{\"productId\":\"$PID\"}" "$B/wishlists/$LID/items")"
check "delete list" "200" "$(code -X DELETE -b "$J" -H "x-csrf-token: $CJ" "$B/wishlists/$LID")"

echo "== q and a =="
SLUG=$(curl -s -H "x-session-id: test-session" "$B/products?limit=1" | python -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["slug"])')
QID=$(post "/products/$SLUG/questions" '{"question":"Does this come with a warranty card in the box?"}' | python -c 'import sys,json;print(json.load(sys.stdin).get("question",{}).get("id",""))')
check "ask question" "true" "$([ -n "$QID" ] && echo true || echo false)"
check "answer question" "201" "$(code -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $CJ" -d '{"body":"Yes, the box includes a one year card."}' "$B/questions/$QID/answers")"
check "one helpful vote" "200" "$(code -b "$J" -H "x-csrf-token: $CJ" -X POST "$B/questions/$QID/helpful")"
check "second helpful vote refused" "409" "$(code -b "$J" -H "x-csrf-token: $CJ" -X POST "$B/questions/$QID/helpful")"

echo "== assistant =="
AR=$(curl -s -H "content-type: application/json" -H "x-csrf-token: $CJ" -b "$J" -d '{"message":"Find me headphones under 2000"}' "$B/assistant/chat")
check "assistant answers" "true" "$(echo "$AR" | python -c 'import sys,json;d=json.load(sys.stdin)["reply"];print(str(bool(d["text"])).lower())')"
check "assistant prices under budget" "true" "$(echo "$AR" | python -c 'import sys,json;d=json.load(sys.stdin)["reply"];print(str(all(p["price"]<=2000 for p in d["products"])).lower())')"
G=$T/guest.txt
rm -f "$G"; curl -s -c "$G" "$B/auth/csrf" > /dev/null
check "assistant order ask needs auth" "true" "$(curl -s -b "$G" -H "content-type: application/json" -H "x-csrf-token: $(csrf "$G")" -d '{"message":"Where is my order?"}' "$B/assistant/chat" | python -c 'import sys,json;print(str(json.load(sys.stdin)["reply"]["needsAuth"]).lower())')"

echo "== admin analytics and segments =="
check "analytics 200" "200" "$(code -b "$A" -H "x-csrf-token: $CA" "$B/admin/analytics?granularity=day")"
check "csv export" "200" "$(code -b "$A" -H "x-csrf-token: $CA" "$B/admin/analytics/export.csv")"
check "segments" "200" "$(code -b "$A" -H "x-csrf-token: $CA" "$B/admin/segments")"
check "abandoned scan" "200" "$(code -b "$A" -c "$A" -H "content-type: application/json" -H "x-csrf-token: $CA" -d '{"hours":1}' -X POST "$B/admin/abandoned/scan")"
check "inventory movements" "200" "$(code -b "$A" -H "x-csrf-token: $CA" "$B/admin/inventory/movements")"

echo "== stock cannot be oversold =="
STOCKPID=$(curl -s "$B/products?limit=1" | python -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["id"])')
ORIG=$(curl -s "$B/products/$STOCKPID/stock" | python -c 'import sys,json;print(json.load(sys.stdin)["stock"])')
curl -s -b "$A" -H "content-type: application/json" -H "x-csrf-token: $CA" -X POST -d "{\"productId\":\"$STOCKPID\",\"quantity\":1,\"mode\":\"set\",\"note\":\"test\"}" "$B/admin/inventory/adjust" > /dev/null
ADDR='{"fullName":"Ananya Rao","phone":"9812345678","pinCode":"560001","house":"1","street":"MG Road","city":"Bengaluru","state":"Karnataka"}'
for i in 1 2 3; do
  curl -s -o "$T/race$i.json" -w "%{http_code}" -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $CJ" \
    -d "{\"items\":[{\"productId\":\"$STOCKPID\",\"quantity\":1}],\"address\":$ADDR,\"paymentMethod\":\"cod\"}" "$B/orders" > "$T/race$i.code" &
done
wait
WON=$(grep -l "^201$" "$T"/race*.code 2>/dev/null | wc -l | tr -d ' ')
LOST=$(grep -l "^409$" "$T"/race*.code 2>/dev/null | wc -l | tr -d ' ')
check "exactly one order wins the last unit" "1" "$WON"
echo "      (refused with 409: $LOST)"
curl -s -b "$A" -H "content-type: application/json" -H "x-csrf-token: $CA" -X POST -d "{\"productId\":\"$STOCKPID\",\"quantity\":$ORIG,\"mode\":\"set\",\"note\":\"restore after test\"}" "$B/admin/inventory/adjust" > /dev/null

# clean the test order and question so the demo stays tidy
for f in "$T"/race*.json; do
  OID=$(python -c "import json;d=json.load(open('$f'));print(d.get('order',{}).get('_id',''))" 2>/dev/null)
  [ -n "$OID" ] && curl -s -b "$J" -H "content-type: application/json" -H "x-csrf-token: $CJ" -X POST -d '{"reason":"test cleanup"}' "$B/orders/$OID/cancel" > /dev/null
done

echo
echo "RESULT: $PASS passed, $FAIL failed"
rm -rf "$T"
[ "$FAIL" -eq 0 ]
