#!/usr/bin/env bash
# Smoke test for the auth, address and order routes after the validation refactor.
# Usage: bash scripts/smoke-auth.sh   (API must run on 127.0.0.1:4000)
set -e
B=http://127.0.0.1:4000/api
OUT=.smoke
mkdir -p "$OUT"
J=$OUT/cookies.txt
rm -f "$J"

csrf() { grep nm_csrf "$J" | awk '{print $7}' | tail -1; }

curl -s -c "$J" "$B/auth/csrf" > /dev/null
C=$(csrf)

echo "1. login"
curl -s -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $C" \
  -d '{"identifier":"customer@novamart.example","password":"Customer@12345"}' "$B/auth/login" > "$OUT/login.json"
python -c "import json;d=json.load(open('$OUT/login.json'));print('   role:',d['user']['role'])"
C=$(csrf)

echo "2. bad address must fail with 422"
curl -s -o "$OUT/bad.json" -w "   status=%{http_code}\n" -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $C" \
  -d '{"fullName":"","phone":"123","pinCode":"99"}' "$B/account/addresses"
python -c "import json;d=json.load(open('$OUT/bad.json'));print('   fields:',sorted(d.get('details',{}).keys()))"

echo "3. good address must pass"
curl -s -o "$OUT/ok.json" -w "   status=%{http_code}\n" -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $C" \
  -d '{"label":"Work","fullName":"Ananya Rao","phone":"9812345678","pinCode":"560001","house":"Flat 402","street":"12 Residency Road","city":"Bengaluru","state":"Karnataka"}' \
  "$B/account/addresses"
python -c "import json;print('   addresses:',len(json.load(open('$OUT/ok.json'))['addresses']))"

echo "4. order with bad address must fail with 422"
curl -s -o "$OUT/badorder.json" -w "   status=%{http_code}\n" -b "$J" -c "$J" -H "content-type: application/json" -H "x-csrf-token: $C" \
  -d '{"items":[{"productId":"000000000000000000000000","quantity":1}],"address":{"fullName":"","phone":"1","pinCode":"1","house":"","street":"","city":"","state":""},"paymentMethod":"cod"}' \
  "$B/orders"

echo "5. pin check"
curl -s -b "$J" -H "content-type: application/json" -H "x-csrf-token: $(csrf)" -d '{"pinCode":"560001"}' "$B/check-pin" | head -c 120; echo

rm -rf "$OUT"
echo "SMOKE DONE"
