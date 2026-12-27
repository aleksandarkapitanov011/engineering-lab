/** Detail drawing of the bolt ISO 4014 – M10 × 50 – 8.8 (scale 2:1), with the thread drawn by the ISO 6410 convention. */
import type { DrawingNote } from '../../../core/types';
import { circle, dim, leader, line, note, part3d, polyline, sheetEnd, sheetStart, text, titleBlock } from '../../../ui/svgdraw';
import { hd, LT, N, notesBlock, T } from '../../common/drafting';
import { BOLT, THREAD } from '../params';

const S = 2;

export const boltNotes: Record<string, DrawingNote> = {
  l50: N(
    LT('l = 50 mm – дължина на болта', 'l = 50 mm – length of the bolt'),
    LT(
      'Дължината на болт се мери от опорната повърхнина под главата до края – главата не се брои. Избира се така, че след гайката да излизат поне 2–3 стъпки резба.',
      'The length of a bolt is measured from the bearing face under the head to the end – the head does not count. It is chosen so that at least 2–3 pitches of thread stick out past the nut.',
    ),
  ),
  b26: N(
    LT('b = 26 mm – дължина на резбата', 'b = 26 mm – thread length'),
    LT(
      'За болт ISO 4014 с l ≤ 125 mm: b = 2·d + 6 = 26 mm. Останалото е гладко стебло – по-здраво при огъване и по-точно в отвора.',
      'For an ISO 4014 bolt with l ≤ 125 mm: b = 2·d + 6 = 26 mm. The rest is a plain shank – stronger in bending and more precise in the hole.',
    ),
  ),
  k: N(
    LT('k = 6,4 mm – височина на главата', 'k = 6.4 mm – head height'),
    LT('Номиналната височина на главата на M10 по ISO 4014 / ISO 4017.', 'The nominal head height of an M10 by ISO 4014 / ISO 4017.'),
  ),
  s16: N(
    LT('s = 16 mm – размер под ключ', 's = 16 mm – width across flats'),
    LT(
      'Разстоянието между срещуположните страни на шестостена – това е номерът на гаечния ключ. Размерът между ъглите е e = s / cos 30° ≈ 17,8 mm (с фаските).',
      'The distance between opposite flats of the hexagon – the size of the spanner. Across the corners e = s / cos 30° ≈ 17.8 mm (with the chamfers).',
    ),
  ),
  m10: N(
    LT('M10 – означение на резбата', 'M10 – thread designation'),
    LT(
      'Метрична резба с номинален диаметър 10 mm. Едрата стъпка 1,5 mm не се пише. Размерът се дава по външния диаметър (дебелата линия), а не по вътрешния.',
      'A metric thread of 10 mm nominal diameter. The coarse pitch of 1.5 mm is not written. The size goes on the major diameter (the thick line), not the minor one.',
    ),
  ),
  convention: N(
    LT('Условно изобразяване на резбата', 'How a thread is drawn'),
    LT(
      'По ISO 6410 резбата не се рисува с витките: външният диаметър е с дебела линия, вътрешният – с тънка, а краят на резбата – с дебела напречна линия. В изглед отгоре вътрешният диаметър е тънка дъга от ¾ окръжност.',
      'By ISO 6410 the thread is not drawn turn by turn: the major diameter is a thick line, the minor diameter a thin one, and the end of the thread a thick line across. In an end view the minor diameter is a thin ¾ circle.',
    ),
  ),
  chamfer: N(
    LT('Фаска на края', 'Chamfer at the end'),
    LT('Фаската до вътрешния диаметър улеснява завиването на гайката и пази първата витка от смачкване.', 'The chamfer down to the minor diameter helps the nut start and protects the first turn from being crushed.'),
  ),
  marking: N(
    LT('Маркировка 8.8 на главата', '8.8 marking on the head'),
    LT(
      'Болтовете от клас 8.8 и по-високи задължително носят класа и знака на производителя на главата – така якостта може да се провери и след години.',
      'Bolts of class 8.8 and higher must carry the class and the maker’s mark on the head, so the strength can be checked even years later.',
    ),
  ),
  designation: N(
    LT('Означение на болта', 'Designation of the bolt'),
    LT(
      '„Болт ISO 4014 – M10 × 50 – 8.8“: стандартът определя формата (шестостенна глава, частична резба), M10 × 50 – резбата и дължината, 8.8 – класа на якост. С това означение болтът се купува, без да се чертае.',
      '“Bolt ISO 4014 – M10 × 50 – 8.8”: the standard fixes the shape (hexagon head, partly threaded), M10 × 50 the thread and the length, 8.8 the property class. With it the bolt is bought without a drawing.',
    ),
  ),
  tol6g: N(
    LT('Поле на допуска 6g', 'Tolerance class 6g'),
    LT(
      'Малката буква е за външна резба (болт), главната – за вътрешна (гайка, 6H). „g“ дава малка хлабина, така че болт и гайка от различни производители винаги се завиват.',
      'A small letter is for an external thread (bolt), a capital one for an internal thread (nut, 6H). “g” leaves a small clearance, so a bolt and a nut from any makers always go together.',
    ),
  ),
  class: N(
    LT('Клас на якост 8.8', 'Property class 8.8'),
    LT(
      'Rm = 8 · 100 = 800 MPa, Re = 8 · 8 · 10 = 640 MPa. Стомана с подобряване (закаляване и отвръщане). Гайката е от клас 8 – поне толкова здрава, че да скъса болта преди резбата ѝ.',
      'Rm = 8 · 100 = 800 MPa, Re = 8 · 8 · 10 = 640 MPa. Quenched and tempered steel. The nut is class 8 – at least strong enough for the bolt to break before its thread strips.',
    ),
  ),
  coat: N(
    LT('Покритие', 'Coating'),
    LT(
      'Цинково ламелно покритие пази от корозия без опасност от водородна крехкост (която заплашва галванично поцинкованите високоякостни болтове).',
      'A zinc flake coating protects against corrosion without the risk of hydrogen embrittlement (which threatens electroplated high-strength bolts).',
    ),
  ),
  grade: N(
    LT('Клас на точност A', 'Product grade A'),
    LT('ISO 4759-1 дава допуските на размерите на стандартните крепежни елементи; клас A е най-точният, за d ≤ 24 mm.', 'ISO 4759-1 gives the tolerances of standard fasteners; grade A is the finest, for d ≤ 24 mm.'),
  ),
  title: N(
    LT('Основен надпис', 'Title block'),
    LT('Наименованието, материалът, мащабът 2:1 (двойно увеличено), номерът на чертежа и листът.', 'The name, the material, the scale 2:1 (twice the size), the drawing number and the sheet.'),
  ),
};

export function boltSvg(): string {
  const Yc = 112;
  const xH0 = 78; // outer face of the head
  const k = BOLT.head.k * S;
  const xH1 = xH0 + k; // bearing face under the head
  const shank = (BOLT.length - BOLT.b) * S;
  const xT = xH1 + shank; // where the thread starts
  const xE = xH1 + BOLT.length * S; // tip
  const r = (BOLT.d / 2) * S;
  const r3 = (THREAD.d3 / 2) * S;
  const e2 = (BOLT.head.s! / Math.cos(Math.PI / 6) / 2) * S; // half across corners
  const c = r - r3; // tip chamfer down to the minor diameter

  let s = sheetStart();
  // Head (corners up and down: the edges between the flats show at ±e/4), with the 30° chamfer at the corners.
  const ch = 1.6;
  s += polyline(
    [
      [xH1, Yc - e2],
      [xH0 + ch, Yc - e2],
      [xH0, Yc - e2 + ch],
      [xH0, Yc + e2 - ch],
      [xH0 + ch, Yc + e2],
      [xH1, Yc + e2],
    ],
    'thick',
  );
  s += line(xH1, Yc - e2, xH1, Yc + e2);
  s += line(xH0 + ch, Yc - e2 / 2, xH1, Yc - e2 / 2) + line(xH0 + ch, Yc + e2 / 2, xH1, Yc + e2 / 2);
  // Shank and thread: major diameter thick to the chamfer, minor diameter thin over the thread, thread end thick.
  s += line(xH1, Yc - r, xE - c, Yc - r) + line(xH1, Yc + r, xE - c, Yc + r);
  s += polyline([
    [xE - c, Yc - r],
    [xE, Yc - r3],
    [xE, Yc + r3],
    [xE - c, Yc + r],
  ]);
  s += note('convention', line(xT, Yc - r3, xE, Yc - r3, 'thin') + line(xT, Yc + r3, xE, Yc + r3, 'thin') + line(xT, Yc - r, xT, Yc + r), {
    x: xT - 3,
    y: Yc - r - 1,
    w: xE - xT + 3,
    h: 2 * r + 2,
  });
  s += line(xH0 - 8, Yc, xE + 8, Yc, 'center');

  // Dimensions.
  s += hd(xH1, Yc + e2, xE, Yc + r3, Yc + e2 + 14, '50', { note: 'l50' });
  s += hd(xT, Yc - r, xE, Yc - r3, Yc - e2 - 10, '26', { note: 'b26' });
  s += hd(xH0, Yc - e2, xH1, Yc - e2, Yc - e2 - 10, '6,4', { note: 'k', outside: true });
  s += dim(xT + 32, Yc + r, xT + 32, Yc - r, 0, 'M10', { note: 'm10' });
  s += leader(xE - c / 2, Yc + r - c / 2, xE + 12, Yc + r + 12, '1 × 45°', 'chamfer');

  // End view from the head side (placed on the right, first-angle projection).
  const xv = 300;
  const rc = e2;
  const hex: [number, number][] = Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 3;
    return [xv + rc * Math.cos(a), Yc - rc * Math.sin(a)];
  });
  s += polyline(hex, 'thick', true);
  s += circle(xv, Yc, (BOLT.head.s! / 2) * S * 0.95, 'thin');
  s += line(xv - rc - 6, Yc, xv + rc + 6, Yc, 'center') + line(xv, Yc - rc - 6, xv, Yc + rc + 6, 'center');
  const sf = (BOLT.head.s! / 2) * S;
  s += hd(xv - sf, Yc + rc / 2, xv + sf, Yc + rc / 2, Yc + rc + 12, '16', { note: 's16' });
  s += note('marking', text(xv, Yc + 2, '8.8', { size: 5 }), { x: xv - 9, y: Yc - 6, w: 18, h: 11 });
  s += text(xv, Yc - rc - 12, T('Изглед откъм главата', 'View on the head'), { size: 3.2, cls: 'label' });
  s += part3d(26, 16, 96, 42, 'bolt', T('изглед за справка', 'reference view'));

  s += notesBlock(26, 200, T('ТЕХНИЧЕСКИ ИЗИСКВАНИЯ', 'TECHNICAL REQUIREMENTS'), [
    { t: T('1. Болт ISO 4014 – M10 × 50 – 8.8.', '1. Bolt ISO 4014 – M10 × 50 – 8.8.'), key: 'designation' },
    { t: T('2. Резба M10 – 6g (ISO 965-1).', '2. Thread M10 – 6g (ISO 965-1).'), key: 'tol6g' },
    { t: T('3. Клас на якост 8.8, маркиран на главата.', '3. Property class 8.8, marked on the head.'), key: 'class' },
    { t: T('4. Цинково ламелно покритие.', '4. Zinc flake coating.'), key: 'coat' },
    { t: T('5. Клас на точност A (ISO 4759-1).', '5. Product grade A (ISO 4759-1).'), key: 'grade' },
  ]);
  s += titleBlock(410, 287, {
    name: T('Болт M10 × 50', 'Bolt M10 × 50'),
    material: T('Стомана, клас на якост 8.8', 'Steel, property class 8.8'),
    scale: '2:1',
    number: 'MD-BJ-002',
    author: 'Mechanical Design',
    date: '2026',
    sheet: '2/3',
    mass: T('0,04 kg', '0.04 kg'),
  });
  return s + sheetEnd();
}
