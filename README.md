# RefillMap frontend

Run from this directory. The generated JavaScript is included, so the server can
start without a build or package installation.

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. After editing TypeScript, rebuild with Node 24.

```sh
node build.mjs
```

The map, locations, route, travel times, transit proximity, neighborhood
populations and availability are illustrative. Demo reports, reviews, favorites,
account state and moderation decisions reset when the page reloads. Enter sample
credentials only. The demo has no network requests and does not persist passwords.

## Backend connection points

| UI flow | Current code | Backend data or action |
| --- | --- | --- |
| Map, filters and station details | `visibleStations`, `mapView`, `demo-data.ts` | Location search, opening hours, status, distance, reviews |
| Map drawing and pins | `drawMap`, `mapPanel` | Replace canvas with MapLibre and use location coordinates |
| Walking route and MBTA | `route` and `transit` form branches | Route geometry and search radius, or stop ID and radius |
| Reports and reviews | `report` form branch | Create a report or a review using the location ID |
| Favorite stations | `favorite` and `remove` click branches | Read, add, or remove a user's saved locations |
| Account and password reset | `login`, `signup`, `reset` form branches | Account auth, reset request and authenticated history |
| Analytics | `statsView` | Coverage and recent broken-report rankings |
| New location and moderation | `suggest`, `moderate` branches | Pending submissions, approval and merge by location ID |

For integration, hook these branches up to the team's routes once they are
defined. Treat the demo fixtures as examples. Validate input and enforce
authentication and authorization on the server.
