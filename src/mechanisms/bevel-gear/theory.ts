/** Theory pages and quiz of the bevel gear pair (Bulgarian and English). */
import type { LText, QuizQuestion, TheoryPage } from '../../core/types';
import { B, DE1, DELTA1, DELTA2, I, M, MM, MOUNT_A1, RE, Z1, Z2 } from './params';
import { conesFig, forcesFig, mountingFig, teethFig, tredgoldFig } from './theoryFigs';

/** Bulgarian text uses a decimal comma: numbers formatted with a point are converted here. */
const L = (bg: string, en: string): LText => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });
const deg = (r: number): string => ((r * 180) / Math.PI).toFixed(1);
const zv1 = Z1 / Math.cos(DELTA1);
const zv2 = Z2 / Math.cos(DELTA2);

export const theory: TheoryPage[] = [
  {
    id: 'cones',
    title: L('Пресичащи се оси и делителни конуси', 'Intersecting axes and pitch cones'),
    sentences: [
      L(
        'Коничната предавка предава въртене между ==пресичащи се оси==, най-често под __Σ = 90°__.',
        'A bevel gear pair transmits rotation between ==intersecting axes==, most often at __Σ = 90°__.',
      ),
      L(
        'Вместо делителни окръжности двете колела имат **делителни конуси**, които се търкалят един по друг без хлъзгане.',
        'Instead of pitch circles the two gears have **pitch cones**, which roll on each other without slipping.',
      ),
      L(
        `Ъглите на конусите следват броя на зъбите: tg δ₁ = z₁/z₂ = ${Z1}/${Z2} → δ₁ ≈ ${deg(DELTA1)}°, δ₂ = 90° − δ₁ ≈ ${deg(DELTA2)}°.`,
        `The cone angles follow the numbers of teeth: tan δ₁ = z₁/z₂ = ${Z1}/${Z2} → δ₁ ≈ ${deg(DELTA1)}°, δ₂ = 90° − δ₁ ≈ ${deg(DELTA2)}°.`,
      ),
      L(
        `Двата конуса имат ((общ връх)) – точката, където се пресичат осите. Предавателното отношение е i = z₂/z₁ = ${I.toFixed(1)}.`,
        `The two cones share ((one apex)) – the point where the axes meet. The gear ratio is i = z₂/z₁ = ${I.toFixed(1)}.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 1 – делителни конуси с общ връх', 'fig. 1 – pitch cones with a common apex'),
      formulaNote: L('δ₁ + δ₂ = Σ = 90°', 'δ₁ + δ₂ = Σ = 90°'),
      sticky: L('i = z₂/z₁ = tg δ₂ – отношението се вижда направо от ъглите на конусите.', 'i = z₂/z₁ = tan δ₂ – the ratio can be read straight from the cone angles.'),
    },
    formula: 'tg δ₁ = z₁ / z₂     i = z₂ / z₁ = tg δ₂',
    illustration: conesFig,
  },
  {
    id: 'teeth',
    title: L('Зъби, които се смаляват', 'Teeth that shrink'),
    sentences: [
      L(
        'Всички линии на зъба отиват към върха на конуса, затова **зъбите се смаляват** от широкия към тесния край.',
        'Every line of the tooth runs to the cone apex, so **the teeth get smaller** from the wide end to the narrow end.',
      ),
      L(
        `Модулът и диаметрите се дават на ==външния (широкия) край==: m = ${M} mm, dₑ₁ = m·z₁ = ${DE1} mm – там се мерят най-лесно.`,
        `The module and the diameters are given at the ==outer (wide) end==: m = ${M} mm, dₑ₁ = m·z₁ = ${DE1} mm – that is where they are easiest to measure.`,
      ),
      L(
        `Конусното разстояние е Rₑ = dₑ/(2·sin δ) ≈ ${RE.toFixed(1)} mm. Ширината на зъба се ограничава: __b ≤ Rₑ/3__, тук b = ${B} mm.`,
        `The cone distance is Rₑ = dₑ/(2·sin δ) ≈ ${RE.toFixed(1)} mm. The face width is limited: __b ≤ Rₑ/3__, here b = ${B} mm.`,
      ),
      L(
        `По-широк зъб не помага: към върха зъбите стават твърде малки. Силите се смятат по ((средния модул)) mₘ ≈ ${MM.toFixed(2)} mm.`,
        `A wider tooth does not help: towards the apex the teeth become too small. The forces are calculated with the ((mean module)) mₘ ≈ ${MM.toFixed(2)} mm.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 2 – широк и тесен край на зъба', 'fig. 2 – the wide and the narrow end of the tooth'),
      formulaNote: L('mₘ = m·(1 − 0,5·b/Rₑ)', 'mₘ = m·(1 − 0.5·b/Rₑ)'),
    },
    formula: 'Rₑ = dₑ / (2·sin δ)     b ≤ Rₑ / 3',
    illustration: teethFig,
  },
  {
    id: 'tredgold',
    title: L('Еквивалентни цилиндрични колела', 'Virtual spur gears'),
    sentences: [
      L(
        'Метод на Тредголд: в равнината, перпендикулярна на зъба при широкия край (==допълнителния конус==), профилът изглежда като на цилиндрично колело.',
        'Tredgold’s method: in the plane perpendicular to the tooth at the wide end (the ==back cone==), the profile looks like that of a spur gear.',
      ),
      L(
        `Това цилиндрично колело има радиус rᵥ = Rₑ·tg δ и **zᵥ = z / cos δ** зъба: тук zᵥ₁ ≈ ${zv1.toFixed(1)}, zᵥ₂ ≈ ${zv2.toFixed(1)}.`,
        `That spur gear has the radius rᵥ = Rₑ·tan δ and **zᵥ = z / cos δ** teeth: here zᵥ₁ ≈ ${zv1.toFixed(1)}, zᵥ₂ ≈ ${zv2.toFixed(1)}.`,
      ),
      L(
        'Подрязването, якостта на зъба и препокриването се проверяват по ((еквивалентните колела)) – с формулите за цилиндрични колела.',
        'Undercut, tooth strength and the contact ratio are checked on the ((virtual gears)) – with the formulas for spur gears.',
      ),
      L(
        `Затова малкото колело може да има __по-малко от 17 зъба__: z₁ = ${Z1}, но zᵥ₁ ≈ ${zv1.toFixed(1)} ≥ 17 и няма подрязване.`,
        `That is why the pinion may have __fewer than 17 teeth__: z₁ = ${Z1}, but zᵥ₁ ≈ ${zv1.toFixed(1)} ≥ 17, so there is no undercut.`,
      ),
    ],
    annotations: {
      caption: L('фиг. 3 – допълнителни конуси и радиуси rᵥ', 'fig. 3 – back cones and the radii rᵥ'),
      sticky: L('Голямото колело „вижда“ огромно еквивалентно колело: zᵥ₂ > 100.', 'The large gear “sees” a huge virtual gear: zᵥ₂ > 100.'),
    },
    formula: 'zᵥ = z / cos δ     rᵥ = Rₑ · tg δ',
    illustration: tredgoldFig,
  },
  {
    id: 'forces',
    title: L('Сили в коничното зацепване', 'Forces in the bevel mesh'),
    sentences: [
      L(
        'Силата в зъба се разлага на три: **обиколна** Ft = 2M₁/dₘ₁, **радиална** Fr и **осова** Fa.',
        'The tooth force splits into three: **tangential** Ft = 2M₁/dₘ₁, **radial** Fr and **axial** Fa.',
      ),
      L(
        'При Σ = 90° осовата сила на едното колело е ==радиалната сила на другото==: Fa₁ = Fr₂ и Fr₁ = Fa₂.',
        'At Σ = 90° the axial force of one gear is ==the radial force of the other==: Fa₁ = Fr₂ and Fr₁ = Fa₂.',
      ),
      L(
        'Осовите сили винаги __избутват колелата от върха__ – към основите на конусите, независимо от посоката на въртене.',
        'The axial forces always __push the gears away from the apex__ – towards the backs of the cones, whatever the direction of rotation.',
      ),
      L(
        'Затова лагерът до всяко колело трябва да поема и ((осова сила)), а колелата не могат да заклинят при натоварване.',
        'That is why the bearing next to each gear must take an ((axial force)) too, and the gears cannot jam under load.',
      ),
    ],
    annotations: {
      caption: L('фиг. 4 – осовите сили раздалечават колелата', 'fig. 4 – the axial forces push the gears apart'),
      formulaNote: L('Fr₁ = Ft·tg α·cos δ₁', 'Fr₁ = Ft·tan α·cos δ₁'),
    },
    formula: 'Fa₁ = Ft · tg α · sin δ₁ = Fr₂',
    illustration: forcesFig,
  },
  {
    id: 'mounting',
    title: L('Монтаж: върховете трябва да съвпаднат', 'Mounting: the apexes must meet'),
    sentences: [
      L(
        'Малкото колело е __конзолно__ – двата му лагера са зад него, защото другият вал пресича оста му. Лагерът до колелото е най-натоварен.',
        'The pinion is __overhung__ – both its bearings are behind it, because the other shaft crosses its axis. The bearing next to it is the most loaded.',
      ),
      L(
        `Всяко колело се нагласява по оста си с ==подложки== до монтажното разстояние от чертежа (за z₁ – ${MOUNT_A1} mm от върха).`,
        `Each gear is set along its axis with ==shims== to the mounting distance from the drawing (for z₁ – ${MOUNT_A1} mm from the apex).`,
      ),
      L(
        'Проверката е с **боя по зъбите**: петното трябва да е в средата. Колело навътре → към тесния край, навън → към широкия.',
        'The check is done with **marking paste**: the pattern must be in the middle. A gear moved in → towards the toe, out → towards the heel.',
      ),
      L('Затова при ремонт ((подложките се пазят)) и се връщат на същото място.', 'That is why the ((shims are kept)) during a repair and put back in the same place.'),
    ],
    annotations: {
      caption: L('фиг. 5 – подложките местят колелото по оста', 'fig. 5 – the shims move the gear along its axis'),
      warning: L('Без хлабина зъбите заклинват и загряват!', 'Without backlash the teeth jam and overheat!'),
    },
    formula: 'Δa = −(ΔA₁·sin δ₁ + ΔA₂·sin δ₂)',
    illustration: mountingFig,
  },
];

export const quiz: QuizQuestion[] = [
  {
    q: L('Между какви валове предава въртене коничната предавка?', 'Between which shafts does a bevel gear pair transmit rotation?'),
    options: [L('Успоредни', 'Parallel'), L('Пресичащи се', 'Intersecting'), L('Кръстосани, без да се пресичат', 'Crossed, without intersecting'), L('Само съосни', 'Only coaxial')],
    correct: 1,
    explain: L('Осите на двете колела се пресичат в общия връх на конусите – обикновено под 90°.', 'The axes of the two gears meet at the common apex of the cones – usually at 90°.'),
  },
  {
    q: L(`Колко е ъгълът δ₁ при z₁ = ${Z1}, z₂ = ${Z2} и Σ = 90°?`, `What is the angle δ₁ for z₁ = ${Z1}, z₂ = ${Z2} and Σ = 90°?`),
    options: [L('45°', '45°'), L(`≈ ${deg(DELTA1)}°`, `≈ ${deg(DELTA1)}°`), L(`≈ ${deg(DELTA2)}°`, `≈ ${deg(DELTA2)}°`), L('90°', '90°')],
    correct: 1,
    explain: L(`tg δ₁ = z₁/z₂ = 0.4 → δ₁ ≈ ${deg(DELTA1)}°.`, `tan δ₁ = z₁/z₂ = 0.4 → δ₁ ≈ ${deg(DELTA1)}°.`),
  },
  {
    q: L('Къде се дава модулът на коничното колело?', 'Where is the module of a bevel gear given?'),
    options: [
      L('На външния (широкия) край на зъба', 'At the outer (wide) end of the tooth'),
      L('По средата на ширината', 'At the middle of the face width'),
      L('На върха на конуса', 'At the cone apex'),
      L('Където е най-удобно на технолога', 'Wherever the machinist prefers'),
    ],
    correct: 0,
    explain: L(
      'Зъбите се смаляват към върха, затова модулът и диаметрите се дават на външния край, където е най-лесно да се измерят.',
      'The teeth get smaller towards the apex, so the module and the diameters are given at the outer end, where they are easiest to measure.',
    ),
  },
  {
    q: L(`Защо колело с z₁ = ${Z1} зъба няма подрязване?`, `Why does a pinion with z₁ = ${Z1} teeth have no undercut?`),
    options: [
      L('Конични колела никога не се подрязват', 'Bevel gears are never undercut'),
      L(`Еквивалентното колело има zᵥ = z/cos δ ≈ ${zv1.toFixed(1)} ≥ 17 зъба`, `The virtual gear has zᵥ = z/cos δ ≈ ${zv1.toFixed(1)} ≥ 17 teeth`),
      L('Модулът е достатъчно голям', 'The module is large enough'),
      L('Зъбите са по-широки', 'The teeth are wider'),
    ],
    correct: 1,
    explain: L(
      'Подрязването се проверява по еквивалентното цилиндрично колело на допълнителния конус, което има повече зъби от истинското.',
      'Undercut is checked on the virtual spur gear on the back cone, which has more teeth than the real one.',
    ),
  },
  {
    q: L('Накъде сочат осовите сили на двете конични колела?', 'Which way do the axial forces of the two bevel gears point?'),
    options: [
      L('Към върха на конусите', 'Towards the cone apex'),
      L('Навън от върха – раздалечават колелата', 'Away from the apex – they push the gears apart'),
      L('Зависи само от посоката на въртене', 'It depends only on the direction of rotation'),
      L('Няма осови сили', 'There are no axial forces'),
    ],
    correct: 1,
    explain: L(
      'При правите зъби осовите сили винаги избутват колелата към основите на конусите, затова лагерите до колелата поемат и осова сила.',
      'With straight teeth the axial forces always push the gears towards the backs of the cones, so the bearings next to the gears also take an axial force.',
    ),
  },
  {
    q: L('Контактното петно е при тесния край на зъба. Какво трябва да се направи?', 'The contact pattern is at the narrow end of the tooth. What should be done?'),
    options: [
      L('Да се отдалечи колелото от върха (добави подложка)', 'Move the gear away from the apex (add a shim)'),
      L('Да се приближи колелото до върха', 'Move the gear towards the apex'),
      L('Нищо – така е правилно', 'Nothing – that is correct'),
      L('Да се смени маслото', 'Change the oil'),
    ],
    correct: 0,
    explain: L(
      'Петно към тесния край значи, че двойката е твърде навътре: колелото се отдалечава от върха, докато петното отиде в средата.',
      'A pattern at the toe means the pair is too deep: the gear is moved away from the apex until the pattern goes to the middle.',
    ),
  },
];
