import { AttributionControl, Map as MapLibreMap, Marker } from './vendor/maplibre-gl.mjs';
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const BOSTON_COMMON = [
    -71.0656,
    42.355
];
const element = document.createElement('div');
element.className = 'map-canvas';
let map = null;
let markers = [];
export function mountMap(slot) {
    slot.replaceWith(element);
    if (map) {
        map.resize();
        return;
    }
    map = new MapLibreMap({
        container: element,
        style: STYLE,
        center: BOSTON_COMMON,
        zoom: 12.5,
        attributionControl: false
    });
    map.addControl(new AttributionControl({
        compact: true
    }), 'bottom-left');
    map.on('load', ()=>{
        if (map.getLayer('water')) map.setPaintProperty('water', 'fill-color', '#c9e2ec');
        if (map.getLayer('park')) map.setPaintProperty('park', 'fill-color', '#dcebd6');
    });
}
export function showPins(pins, selected) {
    for (const marker of markers)marker.remove();
    markers = pins.map((pin)=>{
        const button = document.createElement('button');
        button.className = `pin ${pin.tone}${pin.id === selected ? ' selected' : ''}`;
        button.dataset.station = String(pin.id);
        button.setAttribute('aria-label', pin.label);
        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = pin.icon;
        button.append(icon);
        const wrapper = document.createElement('div');
        wrapper.className = 'map-pin';
        if (pin.id === selected) wrapper.style.zIndex = '2';
        wrapper.append(button);
        return new Marker({
            element: wrapper,
            anchor: 'top-left'
        }).setLngLat([
            pin.lng,
            pin.lat
        ]).addTo(map);
    });
}
export function focusOn(lat, lng) {
    map?.flyTo({
        center: [
            lng,
            lat
        ],
        zoom: Math.max(map.getZoom(), 15)
    });
}
export function zoomBy(direction) {
    if (direction > 0) map?.zoomIn();
    else map?.zoomOut();
}
