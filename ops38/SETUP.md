# Capsicum Academy 3.8 — Operations setup and validation

## Scope and cost
Only the separate Capsicum Academy repository and Vercel project are used. The connected Supabase organization is Headline and its two active project slots are occupied. Do not pause, modify, repurpose or connect those databases. Free cloud activation requires a separately authorized organization and an available free project slot; otherwise remain offline. No paid services added. The public repo must not contain farm data, passwords, tokens or actual supplier quotes.

## Home Assistant / ESPHome
Reference: https://developers.home-assistant.io/docs/api/rest/ and https://esphome.io/components/sensor/sht3xd/ .
1. Use a local farm gateway computer running Home Assistant; configure a separately authorized farm HA installation, not an unrelated household system. Fit a calibrated shielded temperature/RH sensor and confirm board, wiring, power and measurement placement with a qualified installer. The example YAML is only an ESP32 + SHT3xD read-only starting point; validate it with the actual ESPHome version before flashing. Use unique API encryption/OTA/Wi-Fi secrets in a private secrets.yaml. Never use this example to control pumps, fans, mains or chemical dosing.
2. Copy sensors.example.json to a local private file and replace the illustrative entity IDs with actual Home Assistant entity IDs and zones. Each metric must match the expected unit exactly. E.g., Celsius not Fahrenheit; flow L/h not L/min. Missing or mismatched values become unavailable, not zero. The pump entity is an observed state, not proof of measured flow.
3. Use an authorized minimally privileged HA account where possible; create a long-lived token in HA, set HA_URL and HA_TOKEN in the local process environment without committing or sending them in chat. Token stays on the local computer. HTTPS required for remote HA origin; HTTP only to localhost. No port forwarding, redirects or cloud token collection. Revoke the token when no longer needed.
4. Run python ops38/ha_gateway.py --config /path/to/private-sensors.json. Open http://127.0.0.1:8765 on that computer. The dashboard refreshes approximately every 30 seconds on demand. Download the JSON and import in the website's Sensors tab. Alternatively use --once /path/to/new-snapshot.json. There is no continuous cloud stream or background alert service.
5. Commission each sensor against a reference, record timestamp/update behaviour, disconnect a sensor and confirm unavailable/stale flags, compare pump state with a calibrated flow meter. Test safe response to power and network loss with qualified installers. Thresholds in the website are user-set inspection flags, not validated crop targets. Independent local hardware protections must remain operational without internet or the app.

## Physical Android
Open Chrome, load the production app once and wait for service worker activation. Operations → Device diagnostics → Write test marker. Reload, return to diagnostics and read existing marker. Repeat after airplane mode and after reopening installed PWA. Confirm localMarker, indexedDBMatch, serviceWorkerActive and releaseCachePresent. Check browser storage persistence policy separately. The probe does not touch existing farm records. Use actual farm record test data only after backing up, and restore to a separate test profile, not by clearing production site data. Report Android model, Chrome version, online/offline state and results. Desktop/mobile-emulation CI does not establish physical-device success.

## Cloud / restore
Existing cloud/schema.sql is for a dedicated Capsicum project only. It has per-owner RLS. A combined local backup exports both legacyState and structuredRecords, not authentication credentials. Save these two fields as separate JSON files for their respective legacy and v3.5 import workflows. The v3.5 import is non-overlapping only; existing records are never silently overwritten. Manual cloud snapshots currently sync legacy state only. Test two independent accounts, anon denial, revision conflicts and restore before allowing operational data. Cloud sync remains unprovisioned and is not an atomic sync of IndexedDB.

## AGMARKNET
Official dataset https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi . Obtain your authorized data.gov.in API key. Configure AGMARKNET_API_KEY only in Capsicum Academy's Vercel production server environment; no browser key or repository secret. Redeploy, verify endpoint response contains actual dated Capsicum records, check crop variety and price unit, and compare to source. Empty results are not proof of zero market supply. Existing CSV import works without API key.

## Crop protection
Source evidence is a historical registration decision, not current label approval. Current independently verified labels: zero. Obtain current approved label/leaflet, registration certificate and current restrictions; verify exact crop, target, formulation and application setting with qualified review. Do not use historical decisions or food MRLs alone. No pesticide recommendations or dosing schedule added.

## Research
The 3.7 local runner is retained. Actual native model execution needs reviewed software and version-specific inputs. No calibrated farm data are available. The scientific release must distinguish upstream example execution from calibration and independent validation. For real PlantCV tests use rights-cleared standardized plant photos and manually annotated masks, preserving source and method; do not commit private photos. See studio37/RESEARCH.md.

## Procurement
Enter written current vendor quotations using common BOQ/scope and dated validity, including taxes, exclusions and freight only if not included already. No invented supplier quotes, ratings or prices. The original design/BOQ planner stays available. 

Local gateway inspection flags: each private sensor configuration object may optionally specify `limits: [minimum, maximum]` in the configured metric's unit and `stale_seconds` (30–86400). Values must be set and reviewed for that farm; no default crop targets are assumed. The dashboard reports unavailable, stale, clock mismatch and out-of-range observations. It is a read-only, on-demand dashboard, not a background alarm, equipment controller or replacement for independent hardware safety protections.
