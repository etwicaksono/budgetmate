/* global __dirname, Buffer, console, process */
// Run from the repository root: node scripts/generate-home-previews.cjs
const { mkdir } = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

const images = path.join(__dirname, '../public/images');
const output = path.join(images, 'demo');
const width = 960;
const height = 470;
const navy = '#1e3a5f';
const ink = '#17283e';
const muted = '#53657a';
const line = '#e2e8ef';
const bg = '#f4f6f8';
const green = '#087760';
const red = '#c62e45';
const blue = '#406dba';

const rect = (x, y, w, h, fill = '#fff', r = 0, stroke = 'none') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
const rule = (x, y, w) => rect(x, y, w, 1, line);
const escape = (s) =>
  String(s).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
const text = (x, y, s, size = 13, color = ink, weight = 500, anchor = 'start') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${escape(s)}</text>`;
const circle = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const amount = (value) => `IDR ${value.toLocaleString('en-US')}`;
const gauge = (x, y, w, progress, color = green) =>
  rect(x, y, w, 6, '#e8edf1', 3) + rect(x, y, Math.round((w * progress) / 100), 6, color, 3);

function chrome(isDebt) {
  return [
    rect(0, 0, width, 37),
    rule(0, 36, width),
    rect(758, 7, 102, 23, isDebt ? red : navy, 12),
    text(809, 22, isDebt ? '+  Credit' : '+  Transaction', 11, '#fff', 700, 'middle'),
    circle(883, 18.5, 10.5, '#e5eefc'),
    text(883, 22, 'D', 10, navy, 700, 'middle'),
    text(900, 22, 'Demo', 11, ink, 700),
  ].join('');
}

function period(x, y, label = 'This month') {
  return [
    rect(x, y, 184, 25, '#fff', 5, '#ced8e2'),
    text(x + 92, y + 16, label, 11, muted, 650, 'middle'),
    text(x + 12, y + 16, '‹', 14, muted),
    text(x + 172, y + 16, '›', 14, muted, 500, 'end'),
  ].join('');
}

function widget(x, y, title, body) {
  return `<g transform="translate(${x} ${y})">${rect(0, 0, 300, 214, '#fff', 6, line)}
    ${text(13, 24, title, 14, ink, 700)}${rule(0, 35, 300)}${body}</g>`;
}

function dashboard() {
  const accounts = [
    ['Bank Account', 8200000, navy],
    ['Cash', 450000, '#0a7767'],
    ['Digital Wallet', 1150000, '#476dac'],
  ];
  const categories = [
    ['Food & Drinks', 50, green],
    ['Transport', 27, blue],
    ['Other', 23, '#b96815'],
  ];
  return [
    accounts
      .map(([name, value, color], i) => {
        const x = 18 + i * 312;
        return (
          rect(x, 53, 300, 54, color, 6) +
          text(x + 12, 74, name, 12, '#f0f7ff', 650) +
          text(x + 12, 94, amount(value), 16, '#fff', 750)
        );
      })
      .join(''),
    period(388, 119),
    widget(
      18,
      151,
      'Net Worth',
      [
        rect(13, 49, 82, 19, '#eaf1fc', 9),
        text(54, 62, 'Accounts', 10, navy, 700, 'middle'),
        rect(101, 49, 84, 19, '#e8f5ef', 9),
        text(143, 62, 'Receivables', 10, green, 700, 'middle'),
        rect(191, 49, 65, 19, '#fbecef', 9),
        text(223, 62, 'Debts', 10, red, 700, 'middle'),
        text(13, 98, amount(9900000), 27, ink, 750),
        ...[
          ['Account balances', 9800000, ink],
          ['+ Receivables', 300000, green],
          ['− Debts', 200000, red],
        ].map(([label, value, color], index) => {
          const y = 125 + index * 29;
          return (
            rule(13, y - 15, 274) +
            text(13, y, label, 12, muted) +
            text(287, y, amount(value), 12, color, 700, 'end')
          );
        }),
      ].join('')
    ),
    widget(
      330,
      151,
      'Balance Trend',
      [
        text(13, 57, 'TOTAL BALANCE', 10, muted, 700),
        text(13, 81, amount(9800000), 23, ink, 750),
        ...[109, 133, 157, 181].map((y) => rule(13, y, 274)),
        '<path d="M13 169L56 164L91 169L122 150L162 142L203 150L231 124L287 110V181H13Z" fill="#e5eefc"/>',
        '<path d="M13 169L56 164L91 169L122 150L162 142L203 150L231 124L287 110" fill="none" stroke="#406dba" stroke-width="2.5" stroke-linejoin="round"/>',
        text(13, 200, 'Week 1', 10, muted),
        text(287, 200, 'Week 4', 10, muted, 500, 'end'),
      ].join('')
    ),
    widget(
      642,
      151,
      'Expenses by Category',
      [
        circle(150, 108, 45, '#fff'),
        ...categories.map(
          ([, share, color], i) =>
            `<circle cx="150" cy="108" r="42" fill="none" stroke="${color}" stroke-width="13"
          pathLength="100" stroke-dasharray="${share} ${100 - share}"
          stroke-dashoffset="${i === 0 ? 0 : i === 1 ? -50 : -77}" transform="rotate(-90 150 108)"/>`
        ),
        text(150, 107, 'TOTAL', 9, muted, 700, 'middle'),
        text(150, 123, '2,400,000', 12, ink, 750, 'middle'),
        ...categories.map(
          ([name, share, color], i) =>
            circle(17, 173 + i * 14, 3.5, color) +
            text(26, 177 + i * 14, `${name}  ${share}%`, 10, muted)
        ),
      ].join('')
    ),
    widget(
      18,
      374,
      'Income vs Expenses',
      [
        ...[72, 100, 128, 156].map((y) => rule(14, y, 272)),
        rect(66, 70, 35, 86, green, 3),
        rect(105, 118, 35, 38, red, 3),
        rect(164, 76, 35, 80, green, 3),
        rect(203, 111, 35, 45, red, 3),
        text(103, 175, 'November', 11, muted, 500, 'middle'),
        text(201, 175, 'October', 11, muted, 500, 'middle'),
        circle(86, 193, 3, green),
        text(96, 197, 'Income', 10, muted),
        circle(159, 193, 3, red),
        text(169, 197, 'Expenses', 10, muted),
      ].join('')
    ),
    widget(
      330,
      374,
      'Recent Transactions',
      [
        ['Groceries', 'Digital Wallet', '−', 185000, red],
        ['Transport', 'Cash', '−', 45000, red],
        ['Salary', 'Bank Account', '+', 5500000, green],
      ]
        .map(([name, account, sign, value, color], i) => {
          const y = 67 + i * 50;
          return (
            circle(26, y, 12, color) +
            text(26, y + 4, sign, 14, '#fff', 700, 'middle') +
            text(46, y - 1, name, 13, ink, 700) +
            text(46, y + 14, account, 10, muted) +
            text(287, y + 4, `${sign}${amount(value)}`, 12, color, 700, 'end') +
            (i === 2 ? '' : rule(13, y + 23, 274))
          );
        })
        .join('')
    ),
    widget(
      642,
      374,
      'Budget Status',
      [
        ['Food & Drinks', '1,200,000 / 1,800,000', 67],
        ['Transport', '650,000 / 1,000,000', 65],
        ['Other', '550,000 / 1,200,000', 46],
      ]
        .map(([name, values, progress], i) => {
          const y = 68 + i * 47;
          return (
            text(13, y, name, 12, ink, 650) +
            text(287, y, values, 11, muted, 500, 'end') +
            gauge(13, y + 8, 274, progress)
          );
        })
        .join('')
    ),
  ].join('');
}

function account() {
  const entries = [
    ['Bank Account', 'Bank', 8200000, navy, '#e8eff9'],
    ['Cash', 'Cash', 450000, green, '#e5f4ed'],
    ['Digital Wallet', 'Digital wallet', 1150000, '#6150a8', '#eeeafa'],
  ];
  return [
    rect(18, 42, 231, 405, '#fff', 10, line),
    text(37, 190, 'Net Worth', 13, muted, 700),
    text(37, 225, amount(9900000), 26, ink, 750),
    rule(37, 249, 193),
    ...[
      ['Active', 3],
      ['Archived', 1],
    ].map(([name, count], index) => {
      const x = 37 + 99 * index;
      return (
        rect(x, 268, 94, 60, '#edf3f8', 8) +
        text(x + 47, 291, name, 12, muted, 650, 'middle') +
        text(x + 47, 313, count, 17, ink, 750, 'middle')
      );
    }),
    ...entries.map(([name, type, value, color, tint], i) => {
      const y = 48 + i * 102;
      return (
        rect(266, y, 676, 87, '#fff', 10, line) +
        rect(282, y + 22, 43, 43, tint, 10) +
        rect(294, y + 34, 19, 16, color, 3) +
        rect(295, y + 39, 17, 2, tint) +
        text(341, y + 38, name, 17, ink, 700) +
        text(341, y + 58, type, 12, muted) +
        text(902, y + 50, amount(value), 16, green, 750, 'end') +
        text(923, y + 50, '≡', 16, muted)
      );
    }),
    rect(266, 354, 676, 53, '#fff', 9, '#d2dce6'),
    text(604, 386, '+  Add Account', 14, navy, 700, 'middle'),
  ].join('');
}

function transaction() {
  const entries = [
    ['Groceries', 'Digital Wallet', '−', 185000, red],
    ['Transport', 'Cash', '−', 45000, red],
    ['Transfer', 'Bank Account → Digital Wallet', '−', 300000, blue],
    ['Transfer', 'Digital Wallet ← Bank Account', '+', 300000, blue],
    ['Salary', 'Bank Account', '+', 5500000, green],
  ];
  return [
    period(510, 46, 'November 2026'),
    rect(249, 87, 693, 360, '#fff', 7, line),
    text(264, 111, '5 Records', 13, ink, 700),
    rect(250, 123, 691, 28, '#f5f7fa'),
    text(264, 142, 'November 30, 2026', 12, muted, 650),
    ...entries.map(([name, detail, sign, value, color], i) => {
      const y = 154 + i * 56;
      return (
        rule(264, y + 54, 661) +
        circle(284, y + 26, 13, color) +
        text(284, y + 31, sign, 16, '#fff', 700, 'middle') +
        text(308, y + 24, name, 15, ink, 700) +
        text(308, y + 41, detail, 11, muted) +
        text(923, y + 30, `${sign}${amount(value)}`, 14, color, 700, 'end')
      );
    }),
  ].join('');
}

function debt() {
  return [
    rect(249, 45, 693, 402, '#fff', 7, line),
    text(264, 70, '2 records', 12, muted, 650),
    text(925, 71, 'Remaining: IDR 300,000', 15, red, 700, 'end'),
    rule(250, 82, 691),
    rect(264, 92, 76, 28, '#fbecef', 5),
    text(302, 110, 'Credit', 13, red, 750, 'middle'),
    text(383, 110, 'Debit', 13, green, 750, 'middle'),
    ...[
      ['Shared travel costs', 'Bank Account', 200000, 500000, 60],
      ['Equipment loan', 'Cash', 100000, 400000, 75],
    ].map(([name, source, remaining, total, progress], i) => {
      const y = 138 + i * 117;
      return (
        rule(264, y, 660) +
        rect(264, y + 20, 46, 18, '#fbecef', 9) +
        text(287, y + 33, 'LEND', 9, red, 750, 'middle') +
        text(319, y + 34, name, 15, ink, 750) +
        text(264, y + 58, source, 12, muted) +
        text(924, y + 34, amount(remaining), 16, red, 750, 'end') +
        text(924, y + 56, `${progress}% of ${amount(total)} repaid`, 12, muted, 500, 'end') +
        gauge(591, y + 73, 333, progress, red)
      );
    }),
  ].join('');
}

function budget() {
  return [
    ...[
      ['TOTAL MONTHLY BUDGET', 2400000, 4000000, 60],
      ['TOTAL ANNUAL BUDGET', 21600000, 48000000, 45],
    ].map(([label, spent, limit, progress], i) => {
      const x = 249 + i * 350;
      return (
        rect(x, 44, 343, 70, '#fff', 7, line) +
        text(x + 12, 63, label, 11, muted, 700) +
        text(x + 12, 84, `${amount(spent)} / ${amount(limit)}`, 14, ink, 750) +
        text(x + 330, 83, `${progress}%`, 12, green, 750, 'end') +
        gauge(x + 12, 95, 319, progress)
      );
    }),
    period(505, 123),
    rect(249, 158, 693, 289, '#fff', 7, line),
    rect(262, 171, 148, 25, '#fff', 4, '#cfd9e3'),
    text(276, 187, 'Search categories…', 11, muted),
    ...[
      ['Food & Drinks', '1,200,000 / 1,800,000', 67, '10,700,000 / 21,600,000', 50, '#b96815'],
      ['Transport', '650,000 / 1,000,000', 65, '5,400,000 / 12,000,000', 45, blue],
      ['Other', '550,000 / 1,200,000', 46, '5,500,000 / 14,400,000', 38, green],
    ].map(([name, month, m, year, a, color], i) => {
      const y = 207 + i * 76;
      return (
        rule(250, y, 691) +
        circle(278, y + 36, 10, color) +
        text(295, y + 40, name, 14, ink, 700) +
        text(454, y + 24, 'MONTHLY PACE', 10, muted, 700) +
        text(454, y + 41, month, 12, ink, 650) +
        gauge(454, y + 48, 208, m) +
        text(696, y + 24, 'ANNUAL PACE', 10, muted, 700) +
        text(696, y + 41, year, 12, ink, 650) +
        gauge(696, y + 48, 228, a)
      );
    }),
  ].join('');
}

function analytic() {
  return [
    period(477, 45, 'November 2026'),
    rect(201, 81, 741, 366, '#fff', 7, line),
    rect(211, 90, 170, 28, navy, 4),
    text(296, 108, 'Incomes & Expenses Report', 11, '#fff', 700, 'middle'),
    text(396, 108, 'Balance Trend', 12, muted, 650),
    text(510, 108, 'Cash flow', 12, muted, 650),
    text(603, 108, 'Advanced Charts and Reports', 12, muted, 650),
    rect(202, 128, 739, 42, '#edf3f8'),
    text(216, 154, 'Summary', 12, muted, 700),
    text(673, 154, 'November 2026', 13, ink, 750, 'end'),
    text(923, 154, 'October 2026', 13, ink, 750, 'end'),
    ...[
      ['Net Margin', 3100000, 2350000, green],
      ['Total Income', 5500000, 5200000, green],
      ['Total Expense', -2400000, -2850000, red],
      ['Food & Drinks', -1200000, -1300000, muted],
      ['Transport', -650000, -800000, muted],
      ['Other', -550000, -750000, muted],
    ].map(([label, current, previous, color], i) => {
      const y = 170 + i * 44;
      const shade = (value) => `${value < 0 ? '−' : ''}${amount(Math.abs(value))}`;
      return (
        rule(202, y, 739) +
        text(i < 3 ? 216 : 234, y + 28, label, 14, ink, i < 3 ? 750 : 500) +
        text(673, y + 28, shade(current), 14, color, i < 3 ? 750 : 500, 'end') +
        text(923, y + 28, shade(previous), 14, color, i < 3 ? 750 : 500, 'end')
      );
    }),
  ].join('');
}

const screens = { dashboard, account, transaction, debt, budget, analytic };

// Only copy reviewed, non-personal chrome from the supplied screenshots.
// Never composite a full original or hide private pixels with browser-side overlays.
const safeControls = {
  account: [19, 43, 228, 117],
  transaction: [22, 43, 219, 405],
  debt: [22, 43, 219, 405],
  budget: [22, 43, 219, 405],
  analytic: [22, 43, 173, 405],
};

async function generate(name, render) {
  const h = name === 'dashboard' ? 600 : height;
  const source = await sharp(path.join(images, `${name}-screen.png`))
    .resize({ width })
    .png()
    .toBuffer();
  const crops = [[0, 0, name === 'account' ? 481 : 480, 34]];
  if (safeControls[name]) crops.push(safeControls[name]);
  const layers = await Promise.all(
    crops.map(async ([left, top, w, cropHeight]) => ({
      left,
      top,
      input: await sharp(source)
        .extract({ left, top, width: w, height: cropHeight })
        .png()
        .toBuffer(),
    }))
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}"
    font-family="Arial, sans-serif">${rect(0, 0, width, h, bg)}${chrome(name === 'debt')}${render()}</svg>`;
  await sharp(Buffer.from(svg))
    .composite(layers)
    .webp({ quality: 89 })
    .toFile(path.join(output, `${name}.webp`));
}

async function main() {
  await mkdir(output, { recursive: true });
  await Promise.all(Object.entries(screens).map(([name, render]) => generate(name, render)));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
