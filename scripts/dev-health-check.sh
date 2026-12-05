#!/usr/bin/env bash
# Purple Garden local development health-check & Kong port-forwarding recovery script.
# Usage: ./scripts/dev-health-check.sh
#
# - Checks static Expo web preview server on http://localhost:8081
# - Checks local Supabase Auth health on http://127.0.0.1:54321/auth/v1/health (5s max timeout)
# - If a TCP connection reset occurs while Kong is internally healthy, restarts ONLY
#   supabase_kong_relationship-prototype to clear the stale WSL2/Docker Desktop port-forward
# - Never restarts healthy containers, resets the DB, rebuilds Expo, or touches remote Supabase

set -u

PREVIEW_URL="http://localhost:8081/"
SUPABASE_HEALTH_URL="http://127.0.0.1:54321/auth/v1/health"
KLIPY_PROXY_URL="http://127.0.0.1:54321/functions/v1/klipy-gif-proxy"
KONG_CONTAINER="supabase_kong_relationship-prototype"
TIMEOUT_SECONDS=5

preview_ok=0
backend_ok=0
klipy_ok=0
recovered=0

echo "=== Purple Garden Local Health Check ==="

# 1. Check static preview server on port 8081
preview_err=""
preview_code=$(curl --silent --show-error --max-time "$TIMEOUT_SECONDS" --connect-timeout "$TIMEOUT_SECONDS" \
  -o /dev/null -w "%{http_code}" "$PREVIEW_URL" 2>&1)
preview_rc=$?

if [[ $preview_rc -eq 0 && "$preview_code" == "200" ]]; then
  echo "[OK]   Preview server ($PREVIEW_URL): HTTP $preview_code"
  preview_ok=1
else
  preview_err="$preview_code"
  echo "[FAIL] Preview server ($PREVIEW_URL): unavailable ($preview_err)"
fi

# 2. Check local Supabase Auth health on port 54321 (5s max timeout)
probe_supabase() {
  local tmp_body
  local tmp_err
  tmp_body=$(mktemp)
  tmp_err=$(mktemp)

  local code
  code=$(curl --silent --show-error --max-time "$TIMEOUT_SECONDS" --connect-timeout "$TIMEOUT_SECONDS" \
    -o "$tmp_body" -w "%{http_code}" "$SUPABASE_HEALTH_URL" 2>"$tmp_err")
  local rc=$?

  PROBE_RC=$rc
  PROBE_CODE="$code"
  PROBE_ERR=$(cat "$tmp_err")
  PROBE_BODY=$(cat "$tmp_body")

  rm -f "$tmp_body" "$tmp_err"
}

probe_supabase

if [[ $PROBE_RC -eq 0 && "$PROBE_CODE" == "200" ]]; then
  echo "[OK]   Supabase Auth ($SUPABASE_HEALTH_URL): HTTP $PROBE_CODE"
  backend_ok=1
else
  echo "[WARN] Supabase Auth ($SUPABASE_HEALTH_URL): curl exit $PROBE_RC (HTTP ${PROBE_CODE:-none}) - ${PROBE_ERR:-no details}"

  # 3. Check for connection reset (curl exit 56 or "Connection reset by peer")
  if [[ $PROBE_RC -eq 56 || "$PROBE_ERR" == *"Connection reset"* ]]; then
    echo "[INFO] Connection reset detected; checking internal Kong health..."

    if ! command -v docker >/dev/null 2>&1; then
      echo "[FAIL] Docker CLI not found; cannot inspect or restart $KONG_CONTAINER."
    elif docker exec "$KONG_CONTAINER" kong health >/dev/null 2>&1; then
      echo "[INFO] Internal Kong health is OK (confirmed WSL2/Docker Desktop port-forwarding failure)."
      echo "[INFO] Restarting only $KONG_CONTAINER..."

      if docker restart "$KONG_CONTAINER" >/dev/null 2>&1; then
        # 4. Recheck backend availability after recovery
        for attempt in 1 2 3 4 5; do
          sleep 1
          probe_supabase
          if [[ $PROBE_RC -eq 0 && "$PROBE_CODE" == "200" ]]; then
            echo "[OK]   Supabase Auth recovered after Kong restart (attempt $attempt): HTTP $PROBE_CODE"
            backend_ok=1
            recovered=1
            break
          fi
        done

        if [[ $backend_ok -ne 1 ]]; then
          echo "[FAIL] Supabase Auth still unavailable after restarting $KONG_CONTAINER (curl exit $PROBE_RC, HTTP ${PROBE_CODE:-none}): ${PROBE_ERR:-no details}"
        fi
      else
        echo "[FAIL] Failed to restart $KONG_CONTAINER."
      fi
    else
      echo "[FAIL] Internal Kong health check failed; not restarting container automatically."
    fi
  else
    echo "[FAIL] Non-reset backend error; healthy containers were not restarted."
  fi
fi

# 4b. Check local KLIPY Edge Function availability (OPTIONS preflight: zero quota, zero secrets)
klipy_code=$(curl --silent --show-error --max-time "$TIMEOUT_SECONDS" --connect-timeout "$TIMEOUT_SECONDS" \
  -X OPTIONS -o /dev/null -w "%{http_code}" "$KLIPY_PROXY_URL" 2>&1)
klipy_rc=$?

if [[ $klipy_rc -eq 0 && "$klipy_code" == "200" ]]; then
  echo "[OK]   KLIPY Edge Function ($KLIPY_PROXY_URL): HTTP $klipy_code (OPTIONS preflight)"
  klipy_ok=1
else
  echo "[WARN] KLIPY Edge Function ($KLIPY_PROXY_URL): unavailable ($klipy_code)"
fi

# 5. Summary report
echo "--- Summary ---"
if [[ $preview_ok -eq 1 ]]; then
  echo "Application : UP ($PREVIEW_URL)"
else
  echo "Application : DOWN ($PREVIEW_URL)"
fi

if [[ $backend_ok -eq 1 && $recovered -eq 1 ]]; then
  echo "Backend     : UP (recovered via $KONG_CONTAINER restart)"
elif [[ $backend_ok -eq 1 ]]; then
  echo "Backend     : UP ($SUPABASE_HEALTH_URL)"
else
  echo "Backend     : DOWN ($SUPABASE_HEALTH_URL)"
fi

if [[ $klipy_ok -eq 1 ]]; then
  echo "KLIPY Proxy : UP ($KLIPY_PROXY_URL)"
else
  echo "KLIPY Proxy : DOWN ($KLIPY_PROXY_URL)"
fi

if [[ $preview_ok -eq 1 && $backend_ok -eq 1 && $klipy_ok -eq 1 ]]; then
  exit 0
else
  exit 1
fi
