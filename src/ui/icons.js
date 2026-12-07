/**
 * Static inline SVG icons (thin strokes, currentColor). Parsed by dom.icon().
 * Never interpolate user data into these strings.
 */
const s = (body, vb = '0 0 24 24') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  emblem: s(
    '<circle cx="31" cy="12.5" r="5.2"/><path d="M2 30 L15.5 13.5 L21 19.5 L27.5 12 L46 30" /><path d="M11.4 18.6 L15.5 16.8 L18.6 19.4" stroke-width="1.2"/>',
    '0 0 48 32'
  ),
  crown: s('<path d="M4.5 17.5 L3.5 8.5 L8.5 12 L12 5.5 L15.5 12 L20.5 8.5 L19.5 17.5 Z"/><path d="M5 20.5 H19"/>'),
  copy: s('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 5.5 V5 A1.5 1.5 0 0 0 14 3.5 H6 A2.5 2.5 0 0 0 3.5 6 V14 A1.5 1.5 0 0 0 5 15.5 H5.5"/>'),
  check: s('<path d="M5 12.5 L10 17 L19 7.5"/>'),
  share: s('<path d="M12 3.5 V14.5"/><path d="M7.5 8 L12 3.5 L16.5 8"/><path d="M8 11 H6.5 A2 2 0 0 0 4.5 13 V18.5 A2 2 0 0 0 6.5 20.5 H17.5 A2 2 0 0 0 19.5 18.5 V13 A2 2 0 0 0 17.5 11 H16"/>'),
  soundOn: s('<path d="M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z"/><path d="M15.5 9 A4 4 0 0 1 15.5 15"/><path d="M18 6.5 A7.5 7.5 0 0 1 18 17.5"/>'),
  soundOff: s('<path d="M4 9.5 H7.5 L12 5.5 V18.5 L7.5 14.5 H4 Z"/><path d="M16 9.5 L21 14.5 M21 9.5 L16 14.5"/>'),
  flag: s('<path d="M6 21 V3.5"/><path d="M6 4 H17 L14.5 7.5 L17 11 H6"/>'),
  star: s('<path d="M12 3.8 L14.4 8.9 L20 9.6 L15.9 13.4 L17 19 L12 16.2 L7 19 L8.1 13.4 L4 9.6 L9.6 8.9 Z"/>'),
  coin: s('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/>'),
  feather: s('<path d="M19.5 4.5 C12 4.5 6.5 10 6.5 17.5 L4.5 19.5"/><path d="M19.5 4.5 C19.5 12 14 17.5 6.5 17.5"/><path d="M6.5 17.5 L14 10"/>'),
  magnet: s('<path d="M6 4.5 V12 A6 6 0 0 0 18 12 V4.5"/><path d="M6 4.5 H9.5 V12 A2.5 2.5 0 0 0 14.5 12 V4.5 H18" /><path d="M6 8 H9.5 M14.5 8 H18"/>'),
  trophy: s('<path d="M7.5 4 H16.5 V9 A4.5 4.5 0 0 1 7.5 9 Z"/><path d="M7.5 6 H4.5 V7.5 A3 3 0 0 0 7.8 10.5"/><path d="M16.5 6 H19.5 V7.5 A3 3 0 0 1 16.2 10.5"/><path d="M12 13.5 V17"/><path d="M8.5 20 H15.5 L14.5 17 H9.5 Z"/>'),
  close: s('<path d="M6 6 L18 18 M18 6 L6 18"/>'),
  back: s('<path d="M14.5 6 L8.5 12 L14.5 18"/>'),
  minus: s('<path d="M6 12 H18"/>'),
  plus: s('<path d="M6 12 H18 M12 6 V18"/>'),
  play: s('<path d="M8 5.5 L18.5 12 L8 18.5 Z"/>'),
  clock: s('<circle cx="12" cy="13" r="7.5"/><path d="M12 9 V13 L14.8 14.8"/><path d="M10 3.5 H14 M12 3.5 V5.5"/>'),
  podium: s('<path d="M3.5 20.5 V14 H8.5 V20.5 M8.5 20.5 V9.5 H15.5 V20.5 M15.5 20.5 V12 H20.5 V20.5 Z M3 20.5 H21"/>'),
  finish: s('<path d="M5.5 21 V3.5"/><path d="M5.5 4 H18.5 V12.5 H5.5"/><path d="M5.5 4 H9.8 V8.2 H5.5 Z M14.1 4 H18.5 V8.2 H14.1 Z M9.8 8.2 H14.1 V12.5 H9.8 Z" fill="currentColor" stroke="none"/>'),
  wind: s('<path d="M3.5 9 H14.5 A3 3 0 1 0 11.5 6"/><path d="M3.5 13 H18 A3 3 0 1 1 15 16"/><path d="M3.5 17 H9"/>'),
  eye: s('<path d="M2.5 12 C5 7.5 8.5 5.5 12 5.5 C15.5 5.5 19 7.5 21.5 12 C19 16.5 15.5 18.5 12 18.5 C8.5 18.5 5 16.5 2.5 12 Z"/><circle cx="12" cy="12" r="3"/>'),
  remove: s('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12 H15.5"/>'),
  gear: s('<circle cx="12" cy="12" r="3"/><path d="M12 2.8 V5.2 M12 18.8 V21.2 M2.8 12 H5.2 M18.8 12 H21.2 M5.5 5.5 L7.2 7.2 M16.8 16.8 L18.5 18.5 M5.5 18.5 L7.2 16.8 M16.8 7.2 L18.5 5.5"/><circle cx="12" cy="12" r="6.6"/>'),
  expand: s('<path d="M4 9 V4 H9 M15 4 H20 V9 M20 15 V20 H15 M9 20 H4 V15"/>'),
  shrink: s('<path d="M9 4 V9 H4 M20 9 H15 V4 M15 20 V15 H20 M4 15 H9 V20"/>'),
  tap: s('<circle cx="12" cy="9" r="3.2"/><path d="M12 3 V3.4 M6.4 5.6 L6.7 5.9 M17.6 5.6 L17.3 5.9"/><path d="M12 12.5 V20.5"/><path d="M8.5 17 L12 20.5 L15.5 17"/>'),
  hold: s('<path d="M7 14.5 A5.5 5.5 0 1 0 12 6.5"/><path d="M12 3.8 L12 9.2 L9.6 6.5 Z" fill="currentColor"/>'),
  bolt: s('<path d="M13.5 3 L5.5 13.5 H11.5 L10.5 21 L18.5 10.5 H12.5 Z"/>'),
  balloon: s('<path d="M12 3.5 C8.4 3.5 6 6.2 6 9.4 C6 13 9.2 15.6 12 16 C14.8 15.6 18 13 18 9.4 C18 6.2 15.6 3.5 12 3.5 Z"/><path d="M12 16 L11 18 H13 Z"/><path d="M12 18 C12 19.5 13 20 12.5 21"/>'),
  bot: s('<rect x="5" y="8" width="14" height="10.5" rx="3.5"/><path d="M12 8 V5"/><circle cx="12" cy="4" r="1"/><path d="M9.5 13 V13.2 M14.5 13 V13.2" stroke-width="2.2"/>'),
};

/** Rider silhouette with the same coat panels and tinted goggles as the race artwork. */
export const RIDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 40">
  <path fill="#32283d" d="M4 33.1 Q20 33 37 28.7 L41 26.6 Q40.7 30.6 36.5 31.5 Q18 36.9 7 36 Q4.7 35.5 4 33.1Z"/>
  <path fill="#f1c197" d="M7 34.8 Q20 35 36.7 30 L40 28.2 Q38.8 30.4 36.5 31.2 Q18 36.1 8 35.5Z"/>
  <path fill="#42344c" d="M17 21.7 L24.2 21.5 L29.7 25.4 L28.1 30.9 L24.8 31.5 L25.2 27 L21.4 25.9 L18.1 30.2 L15.2 31.9 L12.8 30.3 L16.3 26.7Z"/>
  <path fill="#201e31" d="M12.5 29.7 L16 30.2 L17.8 32 L11.4 33.2 L10.7 31.6Z M25.3 28.7 L28.8 29 L30.9 30.5 L24.5 32.1 L23.7 30.5Z"/>
  <path fill="#663e53" d="M17.1 17 L21 12.7 L26.4 14.1 L29.8 19.7 L28.2 21.3 L23.7 17.9 L23.3 23.3 L16.4 22.6 L16.2 19.5 L12.9 21.5 L11.7 19.6Z"/>
  <path fill="#a76463" d="M17.1 17 L21 12.7 L23.7 14.3 L21.4 18.8 L16.4 22.6 L16.2 19.5 L12.9 21.5 L11.7 19.6Z"/>
  <path fill="#dd9e7e" d="M22.2 10.1 L28.2 10.7 L28.7 13 L27.3 14.4 L24.2 14.5 L21.8 12.7Z"/>
  <path fill="#37283f" d="M21.7 11.3 Q20.5 7.5 24 6.7 Q27.9 5.1 29.1 9.7 L28 11Z"/>
  <path fill="#82adb9" d="M23.6 9.9 L29 9.5 L29.5 11.3 L25.6 12Z"/>
  <path class="rider__scarf" fill="var(--scarf, #e8553d)" d="M25.8 13.6 Q25.4 15.5 23.1 15.6 C17.6 13.1 15.6 17.2 10.3 15.1 Q7.6 13.8 2.5 16.2 L4.6 13.7 L1 13.9 Q6.7 10.1 11.8 12.2 C17 13.8 18.1 10.9 23.8 13Z"/>
</svg>`;
