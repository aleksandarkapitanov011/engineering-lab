import type { QuizQuestion } from '../../core/types';
import { A_MASTER, A_PAD, S_BEST } from './physicsMore';
import { PHI } from './physicsRide';
import { I_FINAL, I_PRIMARY, I_SIXTH, I_TOTAL, TRAIL, Z_F, Z_R } from './params';

const L = (bg: string, en: string) => ({ bg: bg.replace(/(\d)\.(\d)/g, '$1,$2'), en });

export const quiz: QuizQuestion[] = [
  {
    q: L(`Предното зъбно колело има ${Z_F} зъба, задното – ${Z_R}. Колко е предавателното отношение на веригата?`, `The front sprocket has ${Z_F} teeth, the rear one ${Z_R}. What is the ratio of the chain drive?`),
    options: [L(I_FINAL.toFixed(2), I_FINAL.toFixed(2)), L((Z_F / Z_R).toFixed(2), (Z_F / Z_R).toFixed(2)), L(`${Z_R - Z_F}`, `${Z_R - Z_F}`), L(`${Z_R + Z_F}`, `${Z_R + Z_F}`)],
    correct: 0,
    explain: L(`i = z₂/z₁ = ${Z_R}/${Z_F} = ${I_FINAL.toFixed(2)}: задното колело се върти ${I_FINAL.toFixed(2)} пъти по-бавно от предното зъбно колело.`, `i = z₂/z₁ = ${Z_R}/${Z_F} = ${I_FINAL.toFixed(2)}: the rear wheel turns ${I_FINAL.toFixed(2)} times slower than the front sprocket.`),
  },
  {
    q: L('Как се получава общото предавателно отношение от двигателя до колелото?', 'How is the total ratio from the engine to the wheel found?'),
    options: [L('Произведение на първичната, предавката и веригата', 'Product of the primary drive, the gear and the chain'), L('Сбор на трите отношения', 'Sum of the three ratios'), L('Само от предавката', 'From the gear alone'), L('Средно аритметично', 'Their average')],
    correct: 0,
    explain: L(`Отношенията се умножават: i = ${I_PRIMARY.toFixed(2)} · ${I_SIXTH.toFixed(2)} · ${I_FINAL.toFixed(2)} ≈ ${I_TOTAL.toFixed(1)}.`, `The ratios multiply: i = ${I_PRIMARY.toFixed(2)} · ${I_SIXTH.toFixed(2)} · ${I_FINAL.toFixed(2)} ≈ ${I_TOTAL.toFixed(1)}.`),
  },
  {
    q: L('Какво е „следа“ (trail) при предното колело?', 'What is the trail of the front wheel?'),
    options: [
      L('Разстоянието от допира на гумата до точката, в която оста на кормилото пресича пътя', 'The distance from the tyre contact to where the steering axis meets the road'),
      L('Разстоянието между двете оси', 'The distance between the two axles'),
      L('Ходът на вилката', 'The fork travel'),
      L('Ширината на гумата', 'The width of the tyre'),
    ],
    correct: 0,
    explain: L(`Тук следата е ≈ ${Math.round(TRAIL)} mm. Допирът е зад оста на кормилото, затова колелото само се изправя – като колелцето на количка за пазаруване.`, `Here the trail is ≈ ${Math.round(TRAIL)} mm. The contact is behind the steering axis, so the wheel straightens itself – like a shopping trolley castor.`),
  },
  {
    q: L('Съпротивлението на въздуха расте с квадрата на скоростта. Как расте мощността, нужна да го преодолееш?', 'Air drag grows with the square of the speed. How does the power needed to overcome it grow?'),
    options: [L('С куба на скоростта', 'With the cube of the speed'), L('Линейно', 'Linearly'), L('С квадрата', 'With the square'), L('Не зависи от скоростта', 'It does not depend on speed')],
    correct: 0,
    explain: L('P = F·v = ½ρ·c·A·v³. Двойно по-бързо – осем пъти повече мощност. Затова обтекателите са толкова важни.', 'P = F·v = ½ρ·c·A·v³. Twice as fast needs eight times the power. That is why the fairings matter so much.'),
  },
  {
    q: L('Защо вилката е обърната (USD) – дебелите тръби горе?', 'Why is the fork upside down (USD) – thick tubes at the top?'),
    options: [
      L('Там огъващият момент е най-голям, а отдолу масата под пружината е по-малка', 'The bending moment is largest there, and the unsprung mass at the bottom is smaller'),
      L('За да изглежда по-добре', 'Only for looks'),
      L('За да е по-евтина', 'To make it cheaper'),
      L('За да е по-мек ходът', 'To make the travel softer'),
    ],
    correct: 0,
    explain: L('При спиране вилката е конзола, запъната в скобите: моментът е най-голям горе. Леките тънки тръби отдолу намаляват неподресорената маса и колелото следва пътя по-добре.', 'Under braking the fork is a cantilever held in the clamps: the moment is largest at the top. The light thin tubes at the bottom cut the unsprung mass, so the wheel follows the road better.'),
  },
  {
    q: L('Защо на буталата в спирачния апарат силата е по-голяма, отколкото на буталото в помпата?', 'Why is the force on the caliper pistons larger than on the piston of the pump?'),
    options: [
      L('Налягането е същото, но площта им е по-голяма', 'The pressure is the same, but their area is larger'),
      L('Налягането расте по пътя през маркуча', 'The pressure grows on its way through the hose'),
      L('Течността се нагрява и се разширява', 'The fluid heats up and expands'),
      L('Дискът ги дърпа навътре', 'The disc pulls them in'),
    ],
    correct: 0,
    explain: L(`F₂ = F₁·A₂/A₁. Тук площта зад една накладка е ${(A_PAD / A_MASTER).toFixed(1)} пъти по-голяма от тази на помпата. В замяна буталото в помпата трябва да мине по-дълъг път.`, `F₂ = F₁·A₂/A₁. Here the area behind one pad is ${(A_PAD / A_MASTER).toFixed(1)} times that of the pump. In return the piston of the pump has to travel further.`),
  },
  {
    q: L('При какво приплъзване гумата спира най-добре?', 'At what slip does a tyre brake best?'),
    options: [L(`Около ${Math.round(S_BEST * 100)} %`, `About ${Math.round(S_BEST * 100)} %`), L('0 % – без приплъзване', '0 % – no slip'), L('50 %', '50 %'), L('100 % – блокирано колело', '100 % – a locked wheel')],
    correct: 0,
    explain: L('Без никакво приплъзване гумата не предава спирачна сила, а блокирана се влачи и държи по-слабо. ABS държи колелото около най-доброто място.', 'With no slip at all a tyre passes on no braking force, and a locked one drags and grips less. The ABS keeps the wheel near the best point.'),
  },
  {
    q: L('Оборотите се удвояват. Как се променя силата, нужна да обърне буталото в края на хода?', 'The revs double. How does the force needed to turn the piston round at the end of its stroke change?'),
    options: [L('Става 4 пъти по-голяма', 'It becomes 4 times larger'), L('Става 2 пъти по-голяма', 'It becomes twice as large'), L('Става 8 пъти по-голяма', 'It becomes 8 times larger'), L('Не се променя', 'It does not change')],
    correct: 0,
    explain: L('F = m·r·ω²·(1 + r/l): силата зависи от квадрата на оборотите. Затова червената черта е толкова важна.', 'F = m·r·ω²·(1 + r/l): the force goes with the square of the revs. That is why the red line matters so much.'),
  },
  {
    q: L('Защо пилотът пуска спирачката постепенно, докато накланя?', 'Why does a racer let the brake go little by little while leaning in?'),
    options: [
      L('Спирането и завиването делят едно и също сцепление', 'Braking and cornering share the same grip'),
      L('За да не загреят дисковете', 'To keep the discs from heating up'),
      L('За да се вдигнат оборотите', 'To raise the revs'),
      L('За да се отвори окачването', 'To let the suspension extend'),
    ],
    correct: 0,
    explain: L('aₓ² + aᵧ² ≤ (μ·g)²: колкото повече сцепление отива за завиване, толкова по-малко остава за спиране.', 'aₓ² + aᵧ² ≤ (μ·g)²: the more grip goes into cornering, the less is left for braking.'),
  },
  {
    q: L('Караш със 100 km/h и искаш да завиеш надясно. Какво правиш с кормилото?', 'You ride at 100 km/h and want to turn right. What do you do with the handlebar?'),
    options: [L('Бутам десния край напред', 'Push the right end forwards'), L('Дърпам десния край назад', 'Pull the right end back'), L('Бутам левия край напред', 'Push the left end forwards'), L('Не го пипам, само се навеждам', 'Leave it alone and only lean my body')],
    correct: 0,
    explain: L('Колелото сочи за миг наляво, гумите излизат изпод мотоциклета наляво и той пада надясно – в завоя.', 'The wheel points left for a moment, the tyres move out to the left from under the bike, and it falls to the right – into the turn.'),
  },
  {
    q: L('Дърпаща сила действа на добре затегната сглобка. Какво усеща болтът?', 'A pulling force acts on a well-tightened joint. What does the bolt feel?'),
    options: [L('Само малка част от силата', 'Only a small part of the force'), L('Цялата сила', 'The whole force'), L('Двойната сила', 'Twice the force'), L('Силата го разхлабва веднага', 'The force loosens it at once')],
    correct: 0,
    explain: L(`Болтът е пружина, която вече притиска частите. Тук той усеща около ${Math.round(PHI * 100)} % от товара, а останалото само намалява притискането. Хлабавият болт поема всичко.`, `The bolt is a spring that already presses the parts together. Here it feels about ${Math.round(PHI * 100)} % of the load, and the rest only eases the squeeze. A loose bolt takes it all.`),
  },
  {
    q: L('Защо токът от генератора минава през регулатора, преди да стигне до акумулатора?', 'Why does the generator’s current go through the regulator before it reaches the battery?'),
    options: [
      L('За да стане прав и напрежението да остане около 14 V', 'To become direct and to keep the voltage at about 14 V'),
      L('За да започне да сменя посоката си', 'To start changing its direction'),
      L('За да стигне 30 000 V за искрата', 'To reach 30 000 V for the spark'),
      L('За да изстине, преди да влезе в акумулатора', 'To cool down before it enters the battery'),
    ],
    correct: 0,
    explain: L('Генераторът прави променлив ток, а акумулаторът се пълни само с прав. Без регулатора напрежението щеше да расте с оборотите и да го повреди.', 'The generator makes alternating current, but a battery charges only on direct current. Without the regulator the voltage would rise with the revs and damage it.'),
  },
];
