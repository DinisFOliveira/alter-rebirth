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

// Made up after how MB WAY and banks write: nobody has published the real ones.
test('received', () => {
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
    json('2', at(12, 0, 5), 'Ana enviou-lhe 5€'),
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

test('what it says when they come in', () => {
  const said = notes.transfersSaid;
  assert.equal(said([{ way: 'in', amount: 15, who: 'Ana' }]), '🤝 +€15 from Ana');
  assert.equal(said([{ way: 'out', amount: 4.5, who: '' }]), '📤 €4.50 sent');
  assert.equal(said([{ way: 'in', amount: 15 }, { way: 'out', amount: 4 }, { way: 'in', amount: 1 }]), '3 transfers logged: +€16, −€4');
});

test('into the money page: the linked account moves, sent ones are spends and received ones pay you back', () => {
  setNow(at(16));
  const accounts = [{ id: 'r', name: 'Revolut', kind: 'card', app: 'revolut', value: 100, at: at(8) }];
  const state = { money: { ...EMPTY_MONEY, accounts, budget: 310, noSpend: { '2026-12-29': true }, ways: [{ app: 'mbway', acc: 'r' }], log: [{ id: 'x', day: '2026-12-20', amount: 9, cat: 'out', note: 'Rui' }] } };
  const { ready, heard } = notes.readNotes([json('1', at(12), 'Ana enviou-lhe 15€'), json('2', at(13), 'Enviou 20€ para Rui')], new Set(), state.money);
  const next = { ...state, ...notes.withTransfers(state, ready, heard) };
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
  assert.deepEqual(notes.withTransfers(state, []), {}, 'nothing came, nothing changes');
  assert.equal(notes.withTransfers({ money: EMPTY_MONEY }, ready, heard).money.ways[0].acc, null, 'set up before it is in the wallet');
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
