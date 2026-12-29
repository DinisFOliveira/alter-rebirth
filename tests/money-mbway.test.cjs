/** Protects what is read from MB WAY's notifications: which way the money went, how much, who, once; and what paid you back in the budget. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const { feature } = createApp();
const notes = feature('transferNotes');
const money = feature('money');
const { EMPTY_MONEY } = money;

const read = (message, title = 'MB WAY') => {
  const n = notes.readNote({ title, message });
  return n && [n.way, n.amount, n.who];
};

test('received', () => {
  assert.deepEqual(read('Recebeu uma transferência de 10€.'), ['in', 10, ''], 'how MB WAY says it');
  // The others are made up after how banks write.
  assert.deepEqual(read('João Silva enviou-lhe 10,00€'), ['in', 10, 'João Silva']);
  assert.deepEqual(read('O João Silva enviou-te 7,50 €.'), ['in', 7.5, 'João Silva']);
  assert.deepEqual(read('Recebeu uma transferência de 1.250,00 € de Ana Sousa'), ['in', 1250, 'Ana Sousa']);
  assert.deepEqual(read('Recebeste 12 € de Ana Sousa através de MB WAY', 'Transferência recebida'), ['in', 12, 'Ana Sousa']);
  assert.deepEqual(read('Ana aceitou o seu pedido de 5€'), ['in', 5, 'Ana']);
  assert.deepEqual(read('You received €20.00 from Ana Sousa', 'MB WAY'), ['in', 20, 'Ana Sousa']);
  assert.deepEqual(read('Recebeu 10,00 EUR de 912 345 678'), ['in', 10, '…678'], 'never a whole phone number');
});

test('sent and paid', () => {
  assert.deepEqual(read('Enviou 15,00 € para João Silva'), ['out', 15, 'João Silva']);
  assert.deepEqual(read('A sua transferência de 15€ para João Silva foi aceite'), ['out', 15, 'João Silva']);
  assert.deepEqual(read('A sua transferência de 15€ para João Silva foi recebida'), ['out', 15, 'João Silva']);
  assert.deepEqual(read('Compra de 23,40€ em Loja do Bairro. Saldo: 100,00€'), ['out', 23.4, 'Loja do Bairro']);
  assert.deepEqual(read('Pagamento de 4,20 € efetuado com sucesso'), ['out', 4.2, '']);
});

test('no money moved, so nothing is logged', () => {
  for (const text of [
    'João Silva pediu-lhe 10,00€',
    'Tem um pedido de 10€ de João Silva por aceitar',
    'A sua transferência de 15€ para João Silva foi recusada',
    'Compra de 30€ cancelada',
    'Confirme a compra de 30€ em Loja',
    'O seu código é 123456',
    'Tem uma nova mensagem',
    'Ganhe 5€ em cada amigo que convidar',
  ])
    assert.equal(read(text), null, text);
});

test('money it can’t place is left for you', () => {
  const n = notes.readNote({ title: 'MB WAY', message: 'Novo movimento de 9,99€' });
  assert.deepEqual([n.way, n.amount], [null, 9.99]);
});

const at = (h, m = 0, s = 0) => new Date(2026, 11, 29, h, m, s).getTime();
const json = (id, when, message, title = 'MB WAY') => JSON.stringify({ id, at: when, title, message });

test('each one once, and two friends sending the same are two', () => {
  const list = [
    json('1', at(12), 'Ana enviou-lhe 5€'),
    json('2', at(12, 0, 2), 'Ana enviou-lhe 5€'),
    json('3', at(12, 1), 'Rui enviou-lhe 5€'),
    json('4', at(12, 1, 30), 'Recebeu 5€'),
    json('5', at(13), 'Ana pediu-lhe 5€'),
    json('8', at(12, 2), 'Ana Sousa sent you 5€', 'Revolut'),
    json('6', at(14), 'Novo movimento de 9€'),
    json('7', at(15), '', ''),
    'not json',
  ];
  const r = notes.readNotes(list);
  assert.deepEqual(r.ready.map((x) => [x.id, x.way, x.amount, x.who]), [['1', 'in', 5, 'Ana'], ['3', 'in', 5, 'Rui']]);
  assert.deepEqual(r.odd.map((x) => x.id), ['6']);
  assert.deepEqual(r.ids, ['1', '2', '3', '4', '5', '8', '7'], 'the odd one waits for you');
  assert.equal(r.tried, true);
  assert.equal(r.heard, at(15));
  assert.deepEqual(notes.readNotes(list, new Set(['1', '2', '3'])).ready.map((x) => x.id), ['4']);
});

test('friends paying their part of the same dinner: the notifications are all alike', () => {
  const same = 'Recebeu uma transferência de 10€.';
  const r = notes.readNotes([json('1', at(12), same), json('2', at(12, 0, 2), same), json('3', at(12, 0, 40), same), json('4', at(12, 1), same)]);
  assert.deepEqual(r.ready.map((x) => x.id), ['1', '3', '4']);
  const got = r.ready.map((x) => ({ ...x, src: 'mbway' }));
  assert.equal(notes.readNotes([json('5', at(12, 1, 3), same)], new Set(), { log: [], got }).ready.length, 0, 'told again after a restart');
  assert.equal(notes.readNotes([json('6', at(12, 2), same)], new Set(), { log: [], got }).ready.length, 1);
});

test('what it says when they come in', () => {
  const said = (ready, more) => notes.transfersSaid({ ready, ...more });
  assert.equal(said([{ way: 'in', amount: 15, who: 'Ana' }]), '🤝 +€15 from Ana');
  assert.equal(said([{ way: 'out', amount: 4.5, who: '' }]), '📤 €4.50 sent');
  assert.equal(said([{ way: 'in', amount: 15 }, { way: 'out', amount: 4 }, { way: 'in', amount: 1 }]), '3 transfers logged: +€16, −€4');
  assert.equal(said([], { named: [{}] }), '✓ MB WAY: one name filled in');
  assert.equal(said([], { tapped: 5 }), '✓ MB WAY is up to date');
  assert.ok(said([], { tapped: 5, lost: true }).startsWith('No transfer on that screen'));
  assert.ok(said([], { tried: true }).startsWith('✓ The shortcut works'));
  assert.equal(said([]), '');
});

// The screens of MB WAY, as text read from a picture: the clock, the menus and the adverts are in it too.
const SENT = '13:56\nLTE\nEnviou 20€ a Rita\nRita já recebeu o dinheiro na conta.\nHá cashback à tua\nespera. Descobre\nno MB WAY UP!\nFECHAR';
const OPENED = '13:56\nEnviou\n20 €\nPARA\nRita\n+351 910 000 000\n"jantar"\nEnviado\nEnviado de\nPT50 0000 **** 00 00\nPara a conta de\nRITA COSTA\nCusto\n0,10 €\nEnviado hoje às\n11:54\nObter\ncomprovativo';
const REVIEW = '13:56\nRever e enviar\n20 €\nPARA\nRita\n+351 910 000 000\nEnviar de\nPT50 0000\nCusto\nIsento\nENVIAR DINHEIRO';
const ACTIVITY = ['13:56', 'ATIVIDADE', 'CARTÕES MB NET', 'Filtrar', 'Hoje', 'Enviou dinheiro para', '- 20 €', 'Rita', '"cinema"', 'Enviado', '25 dezembro', 'Recebeu dinheiro de', '+ 150 €', 'Avó', 'Recebido', '23 dezembro', 'Enviou dinheiro para', '- 6,50 €', 'Rui Dias', 'Enviado', 'Recebeu dinheiro de', '+ 10 €', '910 000 123', 'Recebido', 'INÍCIO', 'ATIVIDADE', 'UP!', 'MAIS'];

test('a screen says what you sent, which has no notification', () => {
  assert.deepEqual(read(SENT, ''), ['out', 20, 'Rita']);
  assert.deepEqual(read(OPENED, ''), ['out', 20, 'Rita']);
  assert.equal(notes.readNote({ message: OPENED }).desc, 'jantar');
  assert.equal(read(REVIEW, ''), null, 'not sent yet');
  const of = (...screens) => notes.readNotes(screens.map(([text, when], i) => json(String(i), when, text, '')));
  const r = of([SENT, at(13, 56)]);
  assert.deepEqual([r.ready.length, r.heard, r.tapped], [1, 0, at(13, 56)]);
  assert.equal(of([SENT, at(13, 56)], [SENT, at(13, 57)]).ready.length, 1, 'tapped twice');
  assert.equal(of([SENT, at(13, 56)], [SENT, at(15)]).ready.length, 2, 'sent again later');
  const opened = of([OPENED, at(18)]).ready[0];
  assert.deepEqual([opened.day, opened.at], ['2026-12-29', at(11, 54)], 'at the hour it was sent');
  assert.equal(of([SENT, at(11, 54, 30)], [OPENED, at(18)]).ready.length, 1, 'opened later: the same one');
  assert.deepEqual([of([REVIEW, at(12)]).lost, of([REVIEW, at(12)]).odd.length], [true, 0], 'never a question about a screen');
});

// The order Apple's own text reader gave for made-up pictures of the same screens (macOS 26, December 2026).
test('screens in the order the iPhone reads them', () => {
  const sent = '13:56\nLTE 52\nEnviou 20€ a Rita\nRita já recebeu o dinheiro na conta.\nGanhe 5€ com esta oferta.\nDescobre no MB\nWAY UP!\nFECHAR';
  assert.deepEqual(read(sent, ''), ['out', 20, 'Rita'], 'whatever the advert says');
  const opened = '13:56\nLTE 52\nEnviou\nEnviado de\nPara a conta de\nCusto\nEnviado hoje às\n20 €\nPARA\nRita\n+351 910 000 000 "jantar\'\nEnviado\nPT50 0000\nRITA COSTA\n0,10 €\n11:54';
  assert.deepEqual(read(opened, ''), ['out', 20, 'Rita']);
  assert.equal(notes.readNote({ message: opened }).desc, 'jantar');
  assert.equal(notes.readNotes([json('1', at(18), opened, '')]).ready[0].at, at(11, 54));
  const page = ['13:56', 'ATIVIDADE', 'LTE 52', 'CARTÕES MB NET', 'Filtrar', 'Hoje', 'Enviou dinheiro para', 'Rita', '"cinema\'', '- 20 €', 'Enviado', '25 dezembro', 'Recebeu dinheiro de', 'Avó', 'Recebido', '23 dezembro', 'Enviou dinheiro para', 'Rui Dias', '+ 150 €', '- 6,50 €', 'Enviado', 'INiCIO', 'ATIVIDADE', 'UP!', 'MAIS'];
  assert.deepEqual(notes.readActivity(page.join('\n'), '2026-12-29'), [
    { way: 'out', amount: 20, who: 'Rita', desc: 'cinema', day: '2026-12-29' },
    { way: 'in', amount: 150, who: 'Avó', desc: '', day: '2026-12-25' },
    { way: 'out', amount: 6.5, who: 'Rui Dias', desc: '', day: '2026-12-23' },
  ]);
});

test('the activity page: every one on its day, whatever order the picture was read in', () => {
  const want = [['out', 20, 'Rita', '2026-12-29'], ['in', 150, 'Avó', '2026-12-25'], ['out', 6.5, 'Rui Dias', '2026-12-23'], ['in', 10, '…123', '2026-12-23']];
  const got = (lines, today = '2026-12-29') => notes.readActivity(lines.join('\n'), today)?.map((c) => [c.way, c.amount, c.who, c.day]);
  assert.deepEqual(got(ACTIVITY), want);
  const sums = ACTIVITY.filter((l) => l.includes('€'));
  assert.deepEqual(got([...ACTIVITY.filter((l) => !l.includes('€')), ...sums]), want, 'the amounts at the end');
  assert.equal(notes.readActivity(ACTIVITY.join('\n'), '2026-12-29')[0].desc, 'cinema');
  assert.deepEqual(got([...ACTIVITY.filter((l) => !l.includes('€')), ...sums.slice(1)]).map((c) => c[0]), ['in', 'in'], 'one amount missing: none of those is guessed');
  assert.deepEqual(got(['Enviou dinheiro para', '- 3 €', 'Rita', 'Enviado']), [], 'no day on the screen');
  const shop = ['Compra em', 'Loja', '- 12,30 €', 'Pago'];
  assert.deepEqual(got([...ACTIVITY.slice(0, 10), ...shop, ...ACTIVITY.slice(10)]), want, 'something else among them changes none');
  assert.deepEqual(got(['Hoje', 'Enviou dinheiro para', 'Rita', 'Enviado', 'Compra em', 'Loja', 'Pago', '- 3 €', '- 12,30 €']), [], 'which amount is whose? Not guessed');
  assert.deepEqual(got(['Hoje', 'Enviou dinheiro para', '- 3 €', 'Rita', 'Cancelado']), []);
  assert.equal(got(['31 dezembro', 'Recebeu dinheiro de', '+ 3 €', 'Rita', 'Recebido'], '2027-01-02')[0][3], '2026-12-31');
  assert.equal(notes.readActivity(SENT, '2026-12-29'), null);
});

test('the activity page fills in names and what is missing, and nothing twice', () => {
  setNow(at(16));
  const state = { money: { ...EMPTY_MONEY, ways: [{ app: 'mbway', acc: null }],
    log: [{ id: 'mine', day: '2026-12-23', amount: 6.5, cat: 'fun', note: 'Cinema' }, { id: 'pay', day: '2026-12-29', amount: 20, cat: 'food', note: 'Shop', src: 'pay' }],
    got: [{ id: 'g', day: '2026-12-23', amount: 10, src: 'mbway', at: new Date(2026, 11, 23, 9).getTime(), back: true }] } };
  const came = notes.readNotes([json('s', at(15), ACTIVITY.join('\n'), '')], new Set(), state.money);
  assert.deepEqual(came.ready.map((x) => [x.amount, x.who]), [[20, 'Rita'], [150, 'Avó']], 'the cinema was typed by hand, and a payment in a shop is another €20');
  assert.deepEqual(came.named, [{ id: 'g', way: 'in', who: '…123' }]);
  const money = notes.withTransfers(state, came).money;
  assert.deepEqual(money.got.map((e) => [e.amount, e.note, !!e.back]), [[10, '…123', true], [150, 'Avó', false]], 'more than anything you paid for: a gift');
  assert.equal(money.log.at(-1).cat, 'fun', 'by what was written with it');
  assert.equal(money.ways[0].tapped, at(15));
  const again = notes.readNotes([json('t', at(17), ACTIVITY.join('\n'), '')], new Set(), money);
  assert.deepEqual([again.ready.length, again.named.length], [0, 0]);
  assert.equal(notes.transfersSaid(again), '✓ MB WAY is up to date');
  // The notification and the page, both waiting for the app to open.
  const both = notes.readNotes([json('n', new Date(2026, 11, 25, 10).getTime(), 'Recebeu uma transferência de 150€.'), json('s', at(15), ACTIVITY.join('\n'), '')], new Set(), { ...money, got: [], log: [] });
  assert.deepEqual(both.ready.filter((x) => x.amount === 150).map((x) => [x.id, x.who]), [['n', 'Avó']]);
});

test('paid back, or a gift: what you said about that person, or whether you paid for something bigger', () => {
  const log = [{ id: '1', day: '2026-12-20', amount: 40, cat: 'out' }, { id: '2', day: '2026-12-01', amount: 300, cat: 'subs' }, { id: '3', day: '2026-10-01', amount: 200, cat: 'fun' }];
  const back = (amount, who = '', got = []) => notes.looksBack({ log, got }, { amount, who, day: '2026-12-29' });
  assert.deepEqual([back(10), back(40), back(150)], [true, false, false]);
  assert.equal(back(10, 'Avó', [{ note: 'Avó' }]), false);
  assert.equal(back(150, 'Rita', [{ note: 'rita', back: true }]), true);
});

test('into the money page: the linked account moves, sent ones are spends and received ones pay you back', () => {
  setNow(at(16));
  const accounts = [{ id: 'r', name: 'Revolut', kind: 'card', app: 'revolut', value: 100, at: at(8) }];
  const state = { money: { ...EMPTY_MONEY, accounts, budget: 310, noSpend: { '2026-12-29': true }, ways: [{ app: 'mbway', acc: 'r' }], log: [{ id: 'x', day: '2026-12-20', amount: 9, cat: 'out', note: 'Rui' }] } };
  const came = notes.readNotes([json('1', at(12), 'Ana enviou-lhe 15€'), json('2', at(13), 'Enviou 20€ para Rui')], new Set(), state.money);
  const next = { ...state, ...notes.withTransfers(state, came) };
  const m = next.money;
  assert.equal(m.accounts[0].value, 95);
  assert.deepEqual(m.got.map((e) => [e.amount, e.note, e.src, e.acc, e.back]), [[15, 'Ana', 'mbway', 'r', true]]);
  assert.deepEqual([m.log[1].amount, m.log[1].note, m.log[1].cat, m.log[1].src], [20, 'Rui', 'out', 'mbway'], 'what Rui is usually for');
  assert.equal(m.noSpend['2026-12-29'], undefined);
  assert.equal(m.ways[0].heard, at(13));
  // told again after a restart, by the same notification or by the bank
  const again = notes.readNotes([json('9', at(13, 1), 'Enviou 20€ para Rui')], new Set(), m);
  assert.equal(again.ready.length, 0);
  assert.deepEqual(notes.movedIn(m, 'mbway', '2026-12').list.map((e) => e.way), ['out', 'in']);
  assert.deepEqual([notes.movedIn(m, 'mbway', '2026-12').sent, notes.movedIn(m, 'mbway', '2026-12').got], [20, 15]);
  assert.deepEqual(notes.withTransfers(state, notes.readNotes([])), {}, 'nothing came, nothing changes');
  assert.equal(notes.withTransfers({ money: EMPTY_MONEY }, came).money.ways[0].acc, null, 'set up before it is in the wallet');
});

test('what pays you back is there to spend again, from the day it comes; a gift isn’t', () => {
  const log = [{ id: 'd', day: '2026-12-10', amount: 80, cat: 'out' }];
  const of = (got) => ({ money: { ...EMPTY_MONEY, budget: 310, log: [{ id: 'a', day: '2026-11-30', amount: 1, cat: 'food' }, ...log], got } });
  const back = [{ id: 'g', day: '2026-12-12', amount: 60, back: true }];
  const left = (s, d) => money.monthSummary(s, d).left;
  assert.equal(left(of([]), '2026-12-15'), 230);
  assert.equal(left(of(back), '2026-12-15'), 290);
  assert.equal(left(of(back), '2026-12-11'), 230, 'not before it came');
  assert.equal(left(of([{ ...back[0], back: undefined }]), '2026-12-15'), 230);
  assert.equal(money.monthSummary(of(back), '2026-12-15').spent, 80, 'what you paid is still what you paid');
  assert.equal(money.dayAllowance(of(back), '2026-12-11'), money.dayAllowance(of([]), '2026-12-11'), 'the days before stay as they were');
  const day = (s) => money.daySummary(s, '2026-12-31').allowance;
  assert.equal(day(of(back)) - day(of([])), 60, 'the last day has all of it');
  assert.equal(money.lastMonthReview(of(back), '2027-01-03').spent, 20);
});
