import { PAPER_ASPECT, type Picture } from '@/lib/home-story/poses';

// What is printed on the sheets: a five-page tenancy agreement, its Word version, its encrypted
// self, and the padlock. Drawn when the page opens, in the page's own typeface.

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = Math.round(PAGE_WIDTH * PAPER_ASPECT);
const MARGIN = 128;
const SEARCHED_CLAUSE = 'Deposit';

interface PrintedPage {
  title: string;
  subtitle: string;
  clauses: [heading: string, text: string][];
}

const AGREEMENT: PrintedPage[] = [
  {
    title: 'Tenancy agreement',
    subtitle: 'Flat 4, Marlow House',
    clauses: [
      ['The parties', 'This agreement is between the landlord and the tenant named on the last page. It covers the flat, its fittings and the shared stair.'],
      ['Rent', 'Rent is due on the first day of each month by bank transfer. It stays the same for twelve months from the day the tenant moves in.'],
      ['Deposit', 'The tenant pays a deposit of one month’s rent before moving in. The deposit is held by a third party and returned within ten days of the tenant leaving.'],
      ['Repairs', 'The landlord keeps the roof, walls, boiler and wiring in working order. The tenant reports a fault within a week of finding it.'],
    ],
  },
  {
    title: 'Keys and moving in',
    subtitle: 'Page two',
    clauses: [
      ['Keys', 'Two sets of keys are handed over on the first day. A lost key is replaced at cost, and the tenant does not change a lock without asking.'],
      ['Meters', 'Both parties read the gas and electricity meters together and write the numbers down here before the van is unpacked.'],
      ['Post', 'Mail for earlier tenants is left on the shelf by the front door.'],
    ],
  },
  {
    title: 'What is in the flat',
    subtitle: 'Page three',
    clauses: [
      ['Living room', 'One blue sofa, one floor lamp, one rug, one picture above the sofa. The mark on the skirting board was there before.'],
      ['Kitchen', 'Oven, fridge and washing machine, all working on the day of the visit. Four chairs.'],
      ['Bedroom', 'One double bed, one wardrobe with a stiff left door.'],
    ],
  },
  {
    title: 'House rules',
    subtitle: 'Page four',
    clauses: [
      ['Noise', 'The building is quiet after eleven at night. Drums are a conversation to have first.'],
      ['Pets', 'One cat is fine. More than one cat needs a letter.'],
      ['Bins', 'Recycling goes out on Tuesday evening, everything else on Thursday.'],
    ],
  },
  {
    title: 'Signatures',
    subtitle: 'Page five',
    clauses: [
      ['Before you sign', 'Read every page. Ask about anything that is not clear, and write the answer down next to the clause it belongs to.'],
      ['Copies', 'Each party keeps one signed copy of all five pages.'],
    ],
  },
];

type FileKind = 'PDF' | 'DOCX';

interface PrintOptions {
  fontFamily: string;
  /** Below 1 the print is smaller, for screens that cannot show it all. */
  detail: number;
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext('2d')! };
}

/** Writes `text` in lines no wider than `width`, and gives the height of the line after it. */
function writeLines(context: CanvasRenderingContext2D, text: string, x: number, top: number, width: number, lineHeight: number) {
  let y = top;
  let line = '';
  for (const word of text.split(' ')) {
    if (context.measureText(line + word).width > width) {
      context.fillText(line, x, y);
      y += lineHeight;
      line = '';
    }
    line += `${word} `;
  }
  context.fillText(line, x, y);
  return y + lineHeight;
}

const CIPHER_CHARACTERS = '0123456789abcdef/+=%#';

function scramble(text: string) {
  let state = text.length * 7 + 13;
  return text.replace(/[^ ]/g, () => {
    state = (state * 1103 + 1237) % 99991;
    return CIPHER_CHARACTERS[state % CIPHER_CHARACTERS.length];
  });
}

function drawRuler(context: CanvasRenderingContext2D) {
  context.fillStyle = '#eef1f6';
  context.fillRect(0, 0, PAGE_WIDTH, 74);
  context.fillStyle = '#9aa3b2';
  for (let tick = 0; tick <= 40; tick++) {
    const isLong = tick % 5 === 0;
    context.fillRect(MARGIN + tick * 24.6, isLong ? 34 : 46, 2, isLong ? 24 : 12);
  }
}

function drawFileTag(context: CanvasRenderingContext2D, kind: FileKind, fontFamily: string) {
  context.font = `750 52px ${fontFamily}`;
  context.letterSpacing = '-1px';
  const width = context.measureText(kind).width;
  context.fillStyle = kind === 'DOCX' ? '#111827' : '#d92d20';
  context.beginPath();
  context.roundRect(MARGIN, PAGE_HEIGHT - 218, width + 52, 90, 18);
  context.fill();
  context.fillStyle = '#fff';
  context.fillText(kind, MARGIN + 26, PAGE_HEIGHT - 154);
  context.letterSpacing = '0px';
}

function drawSignatures(context: CanvasRenderingContext2D, fontFamily: string) {
  context.font = `450 29px ${fontFamily}`;
  ['Landlord', 'Tenant'].forEach((party, i) => {
    const x = MARGIN + i * 520;
    context.strokeStyle = '#111827';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, 1180);
    context.lineTo(x + 430, 1180);
    context.stroke();
    context.fillStyle = '#6b7280';
    context.fillText(party, x, 1224);

    const pen = x + 30;
    context.strokeStyle = '#1f3fd6';
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(pen, 1150);
    context.bezierCurveTo(pen + 50, 1010, pen + 90, 1200, pen + 120, 1120);
    context.bezierCurveTo(pen + 150, 1050, pen + 170, 1190, pen + 220, 1110);
    context.bezierCurveTo(pen + 250, 1080, pen + 260, 1170, pen + 330, 1120);
    context.stroke();
  });
}

type PageStyle = { kind?: FileKind; isEncrypted?: boolean };

function printPage(number: number, { kind, isEncrypted = false }: PageStyle, { fontFamily, detail }: PrintOptions) {
  const { canvas, context } = canvasOf(Math.round(PAGE_WIDTH * detail), Math.round(PAGE_HEIGHT * detail));
  const { title, subtitle, clauses } = AGREEMENT[number - 1];
  const written = isEncrypted ? scramble : (text: string) => text;
  context.scale(detail, detail);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  if (kind === 'DOCX') drawRuler(context);

  context.fillStyle = '#111827';
  context.font = `700 88px ${fontFamily}`;
  context.letterSpacing = '-3px';
  let y = writeLines(context, written(title), MARGIN, 238, 940, 90);
  context.letterSpacing = '0px';
  context.fillStyle = '#6b7280';
  context.font = `500 30px ${fontFamily}`;
  context.fillText(written(subtitle), MARGIN, y - 22);
  y += 84;

  for (const [heading, text] of clauses) {
    context.fillStyle = '#111827';
    context.font = `650 36px ${fontFamily}`;
    context.fillText(written(heading), MARGIN, y);
    y += 52;
    if (kind === 'DOCX' && heading === SEARCHED_CLAUSE) {
      context.fillStyle = '#cfd8ff';
      context.fillRect(MARGIN - 6, y - 32, 992, 126);
    }
    context.fillStyle = '#374151';
    context.font = `450 29px ${fontFamily}`;
    y = writeLines(context, written(text), MARGIN, y, 980, 42) + 44;
  }

  if (number === AGREEMENT.length) drawSignatures(context, fontFamily);
  if (kind) {
    drawFileTag(context, kind, fontFamily);
  } else {
    context.fillStyle = '#9ca3af';
    context.font = `500 26px ${fontFamily}`;
    context.fillText(String(number), PAGE_WIDTH - 150, PAGE_HEIGHT - 118);
  }
  return canvas;
}

/** The printed sheets, in the order the visitor meets them; each is drawn when it is asked for. */
export const PRINTS: { picture: Picture; print: (options: PrintOptions) => HTMLCanvasElement }[] = [
  { picture: 'lease', print: (options) => printPage(1, { kind: 'PDF' }, options) },
  { picture: 'page2', print: (options) => printPage(2, {}, options) },
  { picture: 'page3', print: (options) => printPage(3, {}, options) },
  { picture: 'page4', print: (options) => printPage(4, {}, options) },
  { picture: 'page5', print: (options) => printPage(5, {}, options) },
  { picture: 'docx', print: (options) => printPage(1, { kind: 'DOCX' }, options) },
  { picture: 'cipher', print: (options) => printPage(1, { kind: 'PDF', isEncrypted: true }, options) },
];

export function printBlank() {
  const { canvas, context } = canvasOf(8, 8);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 8, 8);
  return canvas;
}

export function printMark(shapes: Path2D[], units: number) {
  const size = 1536;
  const { canvas, context } = canvasOf(size, size);
  context.scale(size / units, size / units);
  context.fillStyle = '#fff';
  shapes.forEach((shape) => context.fill(shape));
  return canvas;
}

export function printPadlock() {
  const { canvas, context } = canvasOf(512, 512);
  const ink = '#111827';
  const fillCircle = (x: number, y: number, radius: number) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  };
  context.fillStyle = ink;
  fillCircle(256, 256, 250);

  context.strokeStyle = '#fff';
  context.lineWidth = 34;
  context.beginPath();
  context.arc(256, 218, 62, Math.PI, 0);
  context.lineTo(318, 262);
  context.moveTo(194, 218);
  context.lineTo(194, 262);
  context.stroke();
  context.fillStyle = '#fff';
  context.beginPath();
  context.roundRect(158, 244, 196, 146, 26);
  context.fill();

  context.fillStyle = ink;
  fillCircle(256, 306, 20);
  context.fillRect(247, 308, 18, 42);
  return canvas;
}
