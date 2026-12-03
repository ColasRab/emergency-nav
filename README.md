# Wayfinder

Navigation for Admin, Ynares and their connecting campus walkway. The main page fits one camera/model window with a combined campus map, an estimated-location card, building/floor selectors and the essential controls. Location setup, GPS calibration, reports and advanced model tools open in panels.

## Use the app

1. Select the building and the floor you are physically on.
2. For a known starting point, select **Set location**, choose the **Location area** and **Location floor**, then a room and a place such as **Marsden 201 · Right door**, and select **Use this location**. Corners and aisle positions are also available. For an outdoor start, choose **Campus · entrance / exit and walkways**, select **E · Campus entrance / exit** or another named walkway point, set the phone's facing direction on the map and select **Use this outdoor location**.
3. Confirm which way the phone faces. Select **Set destination** and choose a specific door, clear room position, corridor point or stair landing in **either building**, or **E · Campus entrance / exit**. Options are grouped by building and floor. The gold marker is the destination. Use **Expand** on the campus map to read all room labels and view each Ynares floor; use **Room** for a closer indoor view and **Whole campus** to return.
4. Select **Start navigation** for spoken directions and **Use camera** for the camera direction guide. Follow the modeled route. Select **Reached next point** only when physically there, or use **Set location** to confirm another named point. The model marker does not track walking in this mode.
5. Select **Calibrate GPS → GPS two points**. Only the selected floor's farthest-left and farthest-right modeled doors are available. The first door defaults to the left; selecting the right door first automatically pairs the left as the second. Record both while standing still. Admin uses **Stock Room ↔ ICT 101**; every Ynares floor uses **Male Comfort Room ↔ Female Comfort Room**. If GPS remains uncertain, choose your recorded door under **I am now standing at**, set the phone's facing direction and select **Use this door position**. This confirms the model door with GPS off. **Point and direction** can still align any known point without GPS.

Choose floors manually. Changing floor stops GPS and clears the old position. Each building and floor has its own saved GPS calibration; record the two end doors on that floor before selecting **Use GPS** there. Earlier building-wide or inner-room GPS setups are not reused. Changing building loads the selected building/floor's own setup.

The shared map follows the user's road sketch: **Admin stands vertically on the left**, **E is at the upper entrance**, the **road follows Admin's right side**, then bends below Admin and turns toward **diagonal Ynares at the bottom right**. Cross-building routes use stairs to reach the ground floor, the modeled building entrance, the outdoor junction and road bends, and the other building's entrance. Confirming the next waypoint updates the building and floor when needed and keeps the destination. Outdoor waypoint progress is confirmed manually. Each building's original GPS alignment stays local; the sketch does not establish geographic coordinates or enable outdoor GPS tracking. Admin and Ynares both sit against the road, with their central lobby projections extending into it. The map and 3D preview share the road surface. Pedestrian waypoints skirt both projections, including when passing Admin to reach Ynares; each building connects through its ground-floor entrance.

Campus placement, outdoor path, orientation and distances are **estimates requiring an on-site survey**, as are the existing room dimensions. They are not a verified evacuation plan. The two reconstructed GLB models appear together in the model preview; their source files remain separate. Campus transforms and waypoint definitions are in `lib/navigation/campus.ts`. Room hazards from both buildings affect a cross-building route with their original building and floor scopes. Calibration's left/right labels refer to the original room plan, which is rotated in the campus view; follow the named rooms when recording the two end doors.

QR calibration has been removed from the active app. The former `/admin/anchors` URL redirects to GPS location setup. Legacy QR geometry utilities remain in the repository for compatibility, without a scanner or sticker workflow on the main page.

## How the two-point GPS alignment works

Each named location has coordinates in the reconstructed model. Each point uses at least five fresh GPS fixes spanning four seconds, with a 20-second limit and a cancel button. Cached timestamps do not count. A robust center rejects isolated jumps only when at least five readings and 80% of the batch agree. The retained accuracy radius includes receiver uncertainty and observed spread; it is never divided by the number of readings. The two points must be recorded in the same attempt, no more than ten minutes apart. The app calculates:

`model metres per GPS metre = model separation / GPS separation`

The first point fixes translation, and the two-point baseline fixes scale and direction. East/north GPS coordinates are converted into the model's coordinate frame with the correct handedness. New readings use this alignment. Navigation and wall distances retain the estimated model's metre units; noisy GPS does not rescale the building or the assumed 1.6 m camera height.

The app rejects low-confidence calibration when the baseline is no more than three times the combined endpoint accuracy, or the fitted scale is extreme. Nearly identical GPS readings and cross-floor calibration pairs are rejected. Live tracking calculates a conservative working allowance from the current reading, origin uncertainty and baseline uncertainty, increasing with distance from the calibration origin. Readings with an allowance above 1 m, stale/future readings, or map corrections over 0.35 model metres do not move the marker. The total allowance including map correction must also remain within 1 m. These are rejection thresholds, not proof of metre accuracy.

A GPS baseline that is too short blocks the GPS transform, while both recorded model locations remain available for confirmation. The app offers direct selection of the left or right door and facing direction, including when both GPS coordinates are identical. That path uses a confirmed model point, keeps GPS tracking off and does not save the unreliable fit as a GPS calibration. Progress remains explicit through **Reached next point** or another named-location confirmation.

**Calibration does not improve the phone's GPS precision.** Indoor GPS can be too noisy to distinguish nearby doors or room corners. Two points fit a transform but do not validate the rest of an estimated floor plan. GPS displays an approximate area and an uncertainty circle, without assigning an exact room corner or door label, wall distances or an arrival announcement. Confirmed named points keep their model labels and are explicitly marked as requiring manual updates. **Set location** remains available when GPS cannot be used.

GPS records are saved only in this device's browser, separately for each building, floor and model revision. The current format is version 2 with a floor-specific storage key. Earlier building-wide setups need fresh end-door recordings. Saved data is also checked against the two permitted door IDs and model coordinates. Reopening setup starts a fresh attempt and does not reuse old samples or confirm an old position. A new second-point capture expires after one minute for position confirmation. Calibration records are not uploaded to Supabase or committed to GitHub. **Clear saved calibration** removes the selected floor's setup.

The camera overlay uses GPS/manual position, compass heading and an assumed camera perspective. The model preview uses a 1.6 m eye height; the live overlay assumes a 60° vertical field of view. Camera images do not identify the room or provide visual/inertial motion tracking, depth occlusion or world-anchored AR. Android and iPhone hardware validation remains outstanding.

## Run locally

Use Node.js 24 and npm. `package-lock.json` is the authoritative dependency lockfile.

```powershell
npm ci
npm run dev
```

Open `http://localhost:3000`. Production uses `npm run build` and `npm run start`. Copy `.env.example` to `.env.local` and supply your own values. Phone camera, compass and location permissions require HTTPS.

## Deploy to Vercel

The GitHub repository is `ColasRab/emergency-nav`, with production branch `master` and project root `./`. `vercel.json` selects Next.js, `npm ci` and `npm run build`; `package.json` selects Node.js 24. The live site is [emergency-nav-alpha.vercel.app](https://emergency-nav-alpha.vercel.app).

Configure the names from `.env.example` in Vercel for the environments you use:

- `NEXT_PUBLIC_MAPBOX_TOKEN`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server only
- `HAZARD_ADMIN_TOKEN` — server only

Keep `.env.local` out of GitHub. Public environment values are embedded during builds, so redeploy after changing them. The supplied Supabase project has already had `supabase/migrations/001_hazards.sql` applied.

## Models and estimates

The supplied room numbers appear in the map, 3D floor labels, location and destination choices, route landmarks and downloadable model bundles:

| Building | Floor | Numbered rooms |
| --- | --- | --- |
| Admin | Ground | ICT 101, Computer Lab 102, Admin 103, SBM 104, Euler 105 |
| Ynares | 1st | Clinic 101, Curie 102, Laboratory 103 |
| Ynares | 2nd | Marsden 201, Franklin 202, Rutherford 203 |
| Ynares | 3rd | CLEM 301, Darwin 302/303 |

ICT uses the existing IT Hub room; SBM uses the existing SHS Com Lab room. Stock Room, Faculty Room and comfort rooms keep their names without added numbers. The label update preserves room IDs, geometry, door nodes, graph connections and calibration revision. Saved floor calibration still uses the same physical door points.

The active room reconstructions reproduce the supplied floor plan, with modeled doors, furniture, corridors, fences and stairs. Admin has one floor. Ynares has three floors, including Marsden 201 on the second floor. **More options** contains model downloads and advanced building tools; the main page stays focused on navigation.

Ynares uses confirmed floor-to-floor heights of 3.095 / 3.05 / 2.84 m and relative walking elevations 0 / 3.095 / 6.145 m. Slabs of 0.36 / 0.17 / 0.16 m are already included in those spans. Horizontal dimensions, furniture, door positions, Admin's height and the central entrance are estimated. Destinations include named doors, clear room positions and mapped walkway points. Both endpoints connect through clear aisles, including when they are inside the same room. Reported room hazards also affect temporary destination points. Follow official evacuation signs and staff instructions.

Room-model source: `scripts/room-layouts.json`. Regenerate GLB, OBJ/MTL/textures, metadata, graphs and download bundles with:

```powershell
npm run models:rooms
```

Regeneration replaces estimated building files and resets survey verification/geographic alignment. Changing the model revision invalidates its saved GPS calibration. Original scan GLBs remain at `public/models/admin.glb` and `public/models/ynares.glb`; the original `public/nav_graph.json` is retained separately. The scans are not registered to the room reconstruction. Original Ynares materials/texture were not supplied.

The original-scan conversion pipeline is `npm run models:prepare`, configured by `scripts/model-manifest.json`. The Python graph tools and survey examples remain under `scripts/`, with copies alongside the original project at `C:/Users/colas/Documents/emergency-navigation`. Those survey templates require real measurements and exits before they generate deployment data.

## Reports and voice

**Reports** opens observed-hazard reporting and the current building's shared reports. Next.js API routes and Supabase provide building/floor scope, confirmed closures, expiry, votes, offline queues and live updates. Server secrets stay in server environment variables. No camera frames or GPS calibration records are uploaded. Camera fire/smoke recognition is not enabled.

English and Filipino speech use device voices with captions, mute and volume settings. The previously mentioned external voice folder has not been supplied. `/admin/alignment` and `/admin/hazards` remain available through **More options**.

## Validation

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Browser checks use installed Microsoft Edge and port 3010. They cover compact desktop/phone layouts, rendered model pixels, two-door GPS recording and live updates, saved calibration, poor/identical/denied GPS cases, camera cleanup, shared/offline reports and the live Supabase read endpoint. GPS coordinates and camera feeds in these checks are synthetic, not on-site measurements. No fake hazards are added to the live database.

Campus update verification (2026-12-03): 118 unit checks and the production build pass. Twenty-one navigation browser checks pass, including Marsden → IT Hub → E, E → third-floor Darwin, all-floor map labels, manual building/floor transitions, GPS setup and mocked shared/offline reporting. The separate live Supabase check currently returns HTTP 503; its configured project host does not resolve. The deployed app also reports local mode. Shared syncing needs the Supabase project/URL restored and is not validated by the mocked reporting checks. Run the navigation checks separately with `npm run test:e2e -- --grep-invert "live Supabase"` while that external service is unavailable.

Combined-map screenshots: `reports/campus-combined-map.png`, `reports/campus-route-to-exit.png` and `reports/campus-navigation-mobile.png`. Campus routing checks cover unique node IDs, room furniture attachments in both buildings, ground-only outdoor transitions, destination-building hazards and loss of connectivity when an entrance is missing. Real walking/GPS accuracy and the assumed outdoor route still need on-site validation.

See `reports/gps-location-calibration.md`, `reports/room-reconstruction.md` and `reports/final-implementation-report.md` for implementation details and limitations. Current screenshots are `reports/compact-navigation-desktop.png`, `reports/compact-navigation-mobile.png` and `reports/gps-calibration-points.png`.
