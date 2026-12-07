// The real map: MapLibre GL with OpenFreeMap's free vector tiles (no API key needed).
// Map data © OpenStreetMap contributors; MapLibre shows the credit in the corner.
//
// render() in app.ts rebuilds the page's HTML on every change, which would throw away a map
// each time. So this module keeps one map in its own element and moves that element into the
// placeholder (.map-canvas) of whichever view is showing.
// @ts-ignore: served from server/node_modules by the API server (see server/src/static.ts)
import { AttributionControl, Map as MapLibreMap, Marker } from './vendor/maplibre-gl.mjs';

export interface Pin {
  id: number;
  lat: number;
  lng: number;
  label: string;
  /** CSS class for the pin's color: working, broken, dirty, closed or unreported. */
  tone: string;
  icon: string;
}

const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const BOSTON_COMMON: [number, number] = [-71.0656, 42.355]; // lng, lat

const element = document.createElement('div');
element.className = 'map-canvas';
let map: any = null;
let markers: any[] = [];

/** Puts the map where render() left a .map-canvas placeholder. */
export function mountMap(slot: Element) {
  slot.replaceWith(element);
  if (map) {
    map.resize();
    return;
  }
  map = new MapLibreMap({ container: element, style: STYLE, center: BOSTON_COMMON, zoom: 12.5, attributionControl: false });
  map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
  map.on('load', () => {
    // Positron is gray throughout; tint water and parks toward the app's blues and greens.
    if (map.getLayer('water')) map.setPaintProperty('water', 'fill-color', '#c9e2ec');
    if (map.getLayer('park')) map.setPaintProperty('park', 'fill-color', '#dcebd6');
  });
}

/** Replaces the pins. They're buttons with data-station, so app.ts's click handler selects them. */
export function showPins(pins: Pin[], selected: number) {
  for (const marker of markers) marker.remove();
  markers = pins.map(pin => {
    const button = document.createElement('button');
    button.className = `pin ${pin.tone}${pin.id === selected ? ' selected' : ''}`;
    button.dataset.station = String(pin.id);
    button.setAttribute('aria-label', pin.label);
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = pin.icon;
    button.append(icon);

    // A zero-size wrapper sits on the point; the pin's own CSS puts its tip there.
    const wrapper = document.createElement('div');
    wrapper.className = 'map-pin';
    if (pin.id === selected) wrapper.style.zIndex = '2';
    wrapper.append(button);
    return new Marker({ element: wrapper, anchor: 'top-left' }).setLngLat([pin.lng, pin.lat]).addTo(map);
  });
}

export function focusOn(lat: number, lng: number) {
  map?.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 15) });
}

export function zoomBy(direction: 1 | -1) {
  if (direction > 0) map?.zoomIn();
  else map?.zoomOut();
}
