// Original glass mascots and a layered, parallax-free sky. SVG coordinates
// stay local to each bubble so faces and reflections scale together.
const dyes = {
  azure: ['#c6ffff', '#39faff', '#00bcff', '#0671ff', '#313aef', '#602aff'],
  pink: ['#ffe1fa', '#ff99f2', '#ff48c7', '#fb1586', '#ba0acf', '#8414eb'],
  mint: ['#eeffaf', '#adff4a', '#45f951', '#00d899', '#0494af', '#0955cb'],
  honey: ['#fffbd2', '#fff44a', '#ffca00', '#ff8812', '#fe4c0e', '#e91867'],
  grape: ['#ffeefd', '#f096ff', '#cf53ff', '#8a24ff', '#5021de', '#4222cb'],
};
function face(expression) {
  if (!expression) return '';
  const eye = (x, y) => `
    <ellipse cx="${x}" cy="${y + 1}" rx="8.7" ry="14.5" fill="#fff" opacity=".45"/>
    <ellipse cx="${x}" cy="${y}" rx="8.5" ry="14" fill="#1c124c"/>
    <ellipse cx="${x - 2.2}" cy="${y - 6}" rx="3.2" ry="4" fill="white"/>
    <circle cx="${x + 3}" cy="${y + 6}" r="1.8" fill="#8c85ff"/>`;
  const wink =
    '<path d="M121 102q7 -16 20 -10" stroke="#21124a" stroke-width="7.5" stroke-linecap="round" fill="none"/>';
  const arc =
    '<path d="M59 100q10 -21 20 0" stroke="#21124a" stroke-width="7.5" stroke-linecap="round" fill="none"/>';
  const eyes =
    expression === 'joy'
      ? arc + '<g transform="translate(62 0)">' + arc + '</g>'
      : eye(69, 94) + (expression === 'wink' ? wink : eye(131, 94));
  const mouth =
    expression === 'wow'
      ? '<ellipse cx="100" cy="117" rx="10" ry="13" fill="#281251"/><ellipse cx="100" cy="124" rx="6" ry="4" fill="#ff7298"/>'
      : expression === 'smile'
        ? '<path d="M85 109q15 18 30 0" fill="none" stroke="#210e45" stroke-width="6" stroke-linecap="round"/>'
        : '<path d="M81 111C78 103 91 110 100 110S122 103 119 111C114 140 86 140 81 111" fill="#251044"/><path d="M86 121Q99 112 114 121Q100 141 86 121" fill="#ff557d"/>';
  return `<g transform="translate(${expression === 'wink' ? -10 : expression === 'smile' ? -7 : 9} 6)">
    <g fill="#ff72a4" opacity=".83"><ellipse cx="55" cy="113" rx="12" ry="6.3"/><ellipse cx="145" cy="113" rx="12" ry="6.3"/></g>
    ${eyes}${mouth}</g>`;
}
function orb(id, name, expression, tilt = 0) {
  const c = dyes[name];
  const stops = (items) =>
    items
      .map(([o, color, alpha]) => `<stop offset="${o}%" stop-color="${color}" stop-opacity="${alpha ?? 1}"/>`)
      .join('');
  return `<svg viewBox="0 0 200 200">
    <defs>
      <radialGradient id="body${id}" cx=".42" cy=".28" r=".74">
        ${stops([
          [0, c[1]],
          [34, c[2]],
          [66, c[3]],
          [86, c[4]],
          [96, c[5]],
          [100, c[2]],
        ])}
      </radialGradient>
      <radialGradient id="edge${id}">${stops([
        [0, c[1], 0],
        [76, c[1], 0],
        [92, c[1], 0.28],
        [97, c[0], 0.75],
        [100, c[2], 0.9],
      ])}</radialGradient>
      <linearGradient id="cap${id}" x2=".18" y2="1">${stops([
        [0, c[0], 0.92],
        [60, c[1], 0.22],
        [100, c[1], 0],
      ])}</linearGradient>
      <radialGradient id="base${id}" cx=".5" cy=".97" r=".49">${stops([
        [0, c[0], 1],
        [24, c[1], 0.9],
        [92, c[2], 0],
      ])}</radialGradient>
    </defs>
    <circle cx="100" cy="100" r="98" fill="url(#body${id})"/>
    <circle cx="100" cy="100" r="96" fill="url(#base${id})"/>
    <ellipse cx="95" cy="54" rx="73" ry="45" fill="url(#cap${id})" transform="rotate(-13 95 54)"/>
    <circle cx="100" cy="100" r="98" fill="url(#edge${id})"/>
    <path d="M28 63C36 37 64 15 95 16C103 16 104 21 96 23Q60 28 45 59C37 76 24 78 28 63" fill="white" opacity=".97"/>
    <ellipse cx="28" cy="83" rx="5" ry="7" fill="white" opacity=".85" transform="rotate(15 28 83)"/>
    <path d="M116 20Q151 28 165 60Q145 34 116 30C102 27 103 17 116 20" fill="white" opacity=".33"/>
    <path d="M166 55Q177 70 175 86Q161 83 157 66Z" fill="white" opacity=".18"/>
    <path d="M181 100Q184 158 128 177C117 181 117 173 126 170Q170 152 181 100" fill="${c[0]}" opacity=".67"/>
    <path d="M32 144Q58 176 100 178Q55 183 32 144" fill="white" opacity=".3"/>
    <circle cx="111" cy="180" r="3.5" fill="white" opacity=".6"/>
    <g transform="rotate(${tilt} 100 100)">${face(expression)}</g>
  </svg>`;
}

const characters = [
  ['azure', 'laugh', -12],
  ['pink', 'wink', 11],
  ['mint', 'joy', 14],
  ['honey', 'smile', -10],
];
const extra = ['honey', 'grape', 'mint', 'pink', 'azure', 'grape', 'azure', 'pink', 'honey', 'mint'];
export function mountSky() {
  const sky = document.querySelector('#sky');
  const flock = document.querySelector('#flock');
  flock.innerHTML =
    characters
      .map(
        ([name, expression, tilt], i) =>
          `<div class="orb friend f${i}" style="--light:${dyes[name][3]};--i:${i}">${orb(i, name, expression, tilt)}<i class="spark"></i></div>`,
      )
      .join('') +
    extra
      .map(
        (name, i) =>
          `<div class="orb small s${i}" style="--light:${dyes[name][3]};--i:${i + 4}">${orb(i + 4, name)}</div>`,
      )
      .join('');

  // Stable distribution across screen rotations.
  let seed = 941;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const starfield = document.createElement('div');
  starfield.className = 'stars';
  let stars = '';
  for (let i = 0; i < 280; i++) {
    const x = random() * 100,
      y = random() * 97,
      big = i < 26;
    const size = big ? 6 + random() * 15 : random() * 2.6 + 0.8;
    stars += `<i class="${big ? 'spark' : ''}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${size.toFixed(1)}px;color:${['#83dbff', '#eeeaff', '#a191ff', '#ffafff'][i % 4]};opacity:${(0.25 + random() * 0.7).toFixed(2)};animation-delay:-${i % 7}s"></i>`;
  }
  starfield.innerHTML = stars + '<b></b><b></b><b></b><b></b>';
  sky.prepend(starfield);
}
