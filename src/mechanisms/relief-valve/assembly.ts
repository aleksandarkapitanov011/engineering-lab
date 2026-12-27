/**
 * Assembly of the relief valve. The block is bolted to the power unit already. The poppet goes onto its seat, the
 * spring onto the poppet and the plate onto the spring; the bonnet closes over them on its sealing ring, then the
 * adjusting screw is turned in to the setting (on a test bench with a gauge) and locked with the nut.
 * The sealing ring can be forgotten: the valve still works, but oil seeps out at the thread of the bonnet.
 */
import type { AssemblyDef, LText, ToolChoice } from '../../core/types';
import { SCREW, V0 } from './params';

const L = (bg: string, en: string): LText => ({ bg, en });
const ok = (label: LText, why: LText): ToolChoice => ({ label, ok: true, why });
const bad = (label: LText, why: LText): ToolChoice => ({ label, ok: false, why });
const nb = (v: number, d = 0): string => v.toFixed(d).replace('.', ',');

const POPPET_MOUNT: ToolChoice[] = [
  ok(
    L('Чист, намазан с хидравлично масло, на ръка в седлото', 'Clean, wetted with hydraulic oil, by hand into the seat'),
    L('Правилно. Острият ръб на седлото и конусът трябва да са без драскотини и без нито една песъчинка – иначе клапанът капе.', 'Right. The sharp edge of the seat and the cone must be free of scratches and of every grain of dirt – otherwise the valve drips.'),
  ),
  bad(
    L('Почукване с чук, за да „седне“', 'A tap with a hammer to “seat” it'),
    L('Закаленият конус вдлъбва ръба на седлото. Отпечатъкът е неравен и клапанът вече не затваря плътно.', 'The hardened cone dents the edge of the seat. The print is uneven and the valve no longer shuts tight.'),
  ),
];

const SPRING_MOUNT: ToolChoice[] = [
  ok(
    L('Проверка на L₀ с шублер, после на шийката на конуса', 'Check L₀ with a caliper, then onto the spigot of the poppet'),
    L(
      `Правилно. Пружината трябва да е ${V0.spring.L0} mm свободна. Ако е по-къса, е „седнала“ – отпуснала се е от презареждане и настройката ще е по-ниска.`,
      `Right. The spring must be ${V0.spring.L0} mm free. If it is shorter it has set – it has relaxed from overloading and the setting will come out lower.`,
    ),
  ),
  bad(
    L('Подрязване на една навивка, за да влезе по-лесно', 'Cutting off a coil so that it goes in more easily'),
    L('По-малко навивки – по-корава пружина и друга настройка; краят вече не е шлифован и пружината застава накриво.', 'Fewer coils – a stiffer spring and another setting; the end is no longer ground and the spring stands crooked.'),
  ),
];

const BONNET_MOUNT: ToolChoice[] = [
  ok(
    L('Ключ 41 с динамометър, 120 N·m, винтът развит', 'A 41 spanner with a torque wrench, 120 N·m, the screw backed off'),
    L('Правилно. С развит винт пружината не натиска и капакът ляга чисто на уплътнението.', 'Right. With the screw backed off the spring does not push and the bonnet seats cleanly on its seal.'),
  ),
  bad(
    L('Капакът с винта на настройката', 'The bonnet with the screw at the setting'),
    L(
      `Пружината натиска с ${nb(V0.F1, 0)} N, докато капакът още не е хванал резбата – той се накланя и резбата се захапва.`,
      `The spring pushes with ${V0.F1.toFixed(0)} N before the bonnet has caught its thread – it tilts and the thread galls.`,
    ),
  ),
];

const SCREW_MOUNT: ToolChoice[] = [
  ok(
    L('Шестостен ключ 8, на стенд с манометър до 100 bar', 'An 8 mm hex key, on a bench with a gauge, up to 100 bar'),
    L(
      `Правилно. Настройката се прави по манометъра, не по оборотите: един оборот (${SCREW.pitch} mm) дава около ${nb((V0.R * SCREW.pitch) / (V0.F1 / V0.cfg.setBar), 1)} bar, но триенето и допуските на пружината я разместват.`,
      `Right. The setting is made by the gauge, not by counting turns: one turn (${SCREW.pitch} mm) gives about ${((V0.R * SCREW.pitch) / (V0.F1 / V0.cfg.setBar)).toFixed(1)} bar, but friction and the tolerance of the spring shift it.`,
    ),
  ),
  bad(
    L('Завиване докрай, „за по-сигурно“', 'Turning it all the way in, “to be safe”'),
    L(
      `Пружината става на блок при ${nb(V0.pSolid / 0.1, 0)} bar и клапанът не може да се отвори повече – помпата и маркучите вече не са защитени.`,
      `The spring goes solid at ${(V0.pSolid / 0.1).toFixed(0)} bar and the valve cannot open any further – the pump and the hoses are no longer protected.`,
    ),
  ),
];

const NUT_MOUNT: ToolChoice[] = [
  ok(
    L('Ключ 24, винтът задържан с шестостена', 'A 24 spanner, the screw held with the hex key'),
    L('Правилно. Без да се държи винтът, гайката го завърта и настройката се мести.', 'Right. If the screw is not held, the nut turns it and the setting moves.'),
  ),
  bad(
    L('Капка фиксатор вместо гайка', 'A drop of thread locker instead of the nut'),
    L('Настройката вече не може да се промени без нагряване; сервизът трябва да може да я провери и пренастрои.', 'The setting can no longer be changed without heat; the service must be able to check and reset it.'),
  ),
];

export const assembly: AssemblyDef = {
  parTimeSec: 60,
  steps: [
    {
      partId: 'poppet',
      requires: ['body'],
      hint: L('Конусът ляга в седлото на блока.', 'The poppet goes into the seat of the block.'),
      removeHint: L('Пружината стои на яката му – първо я свалете.', 'The spring stands on its collar – take it off first.'),
      mount: POPPET_MOUNT,
    },
    {
      partId: 'spring',
      requires: ['poppet'],
      hint: L('Пружината се надява на шийката на конуса – първо поставете конуса.', 'The spring goes onto the spigot of the poppet – fit the poppet first.'),
      removeHint: L('Горната шайба я покрива – първо свалете шайбата.', 'The upper plate covers it – take the plate off first.'),
      mount: SPRING_MOUNT,
    },
    {
      partId: 'plate',
      requires: ['spring'],
      hint: L('Шайбата ляга с шийката си в пружината – първо поставете пружината.', 'The plate goes with its spigot into the spring – fit the spring first.'),
      removeHint: L('Капакът я покрива – първо свалете капака.', 'The bonnet covers it – take the bonnet off first.'),
    },
    {
      partId: 'seal',
      requires: ['body'],
      hint: L('Уплътнението ляга на горното чело на блока.', 'The seal goes onto the top face of the block.'),
      removeHint: L('Капакът го притиска – първо свалете капака.', 'The bonnet presses on it – take the bonnet off first.'),
      optional: {
        lockedBy: 'bonnet',
        consequence: L(
          'Капакът е завит без уплътнителния пръстен. Клапанът пак отваря при настройката, но металът на шестостена не уплътнява по резбата: при всеки удар на отварянето масло излиза навън и агрегатът се облива.',
          'The bonnet was screwed in without its sealing ring. The valve still opens at its setting, but the metal of the hexagon does not seal along the thread: at every surge of opening, oil gets out and the power unit is covered in it.',
        ),
        stops: [],
      },
    },
    {
      partId: 'bonnet',
      requires: ['plate'],
      hint: L('Капакът затваря пружината и шайбата – първо поставете шайбата.', 'The bonnet closes over the spring and the plate – fit the plate first.'),
      removeHint: L('Винтът и гайката са в него – първо свалете тях.', 'The screw and the nut are in it – take them off first.'),
      mount: BONNET_MOUNT,
    },
    {
      partId: 'screw',
      requires: ['bonnet'],
      hint: L('Винтът се завива отгоре в капака – първо поставете капака.', 'The screw goes into the top of the bonnet – fit the bonnet first.'),
      removeHint: L('Контрагайката го държи – първо я свалете.', 'The lock nut holds it – take it off first.'),
      mount: SCREW_MOUNT,
    },
    {
      partId: 'nut',
      requires: ['screw'],
      hint: L('Контрагайката се навива на винта до капака – първо поставете винта.', 'The lock nut runs down the screw to the bonnet – fit the screw first.'),
      mount: NUT_MOUNT,
    },
  ],
};
