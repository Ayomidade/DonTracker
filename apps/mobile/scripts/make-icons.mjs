import { Buffer } from 'node:buffer';
import sharp from 'sharp';

const GREEN = '#0F5C4D';
const AMBER = '#FFB22E';
const PIN = 'M80 126C62 103 40 87 40 65a40 40 0 0 1 80 0c0 22-22 38-40 61Z';
const HOUSE = 'M58 66 80 46l22 20h-7v19H85V72H75v13H65V66Z';

function svg({ scale = 1, bg, color = AMBER, house = GREEN }) {
  const cut = house === null;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 160 160">
    <mask id="m"><rect width="160" height="160" fill="#fff"/>${cut ? `<path d="${HOUSE}" fill="#000"/>` : ''}</mask>
    ${bg ? `<rect width="160" height="160" fill="${bg}"/>` : ''}
    <g transform="translate(80 80) scale(${scale}) translate(-80 -81)">
      <g mask="url(#m)">
        <ellipse cx="80" cy="128" rx="30" ry="7" fill="none" stroke="${color}" stroke-width="4"/>
        <path d="${PIN}" fill="${color}"/>
      </g>
      ${cut ? '' : `<path d="${HOUSE}" fill="${house}"/>`}
    </g>
  </svg>`);
}

const save = (input, name, size = 1024) =>
  sharp(input).resize(size, size).png().toFile(`assets/${name}`);

const background = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${GREEN}"/></svg>`
);

await save(svg({ bg: GREEN }), 'icon.png');
await save(svg({ bg: GREEN }), 'favicon.png', 48);
await save(background, 'android-icon-background.png');
await save(svg({ scale: 0.75 }), 'android-icon-foreground.png');
await save(svg({ scale: 0.75, color: '#FFFFFF', house: null }), 'android-icon-monochrome.png');
await save(svg({ scale: 1.2, color: '#FFFFFF', house: null }), 'notification-icon.png', 96);
await save(svg({}), 'splash-icon.png');

console.log('Icons generated');
