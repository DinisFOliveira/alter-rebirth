/** Protects the Tips pages: every ready-made habit has one, they stay short, and what you add yourself is kept. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');
const app = createApp();
const tips = app.feature('habitTips');

test('every ready-made habit has a page', () => {
  assert.deepEqual(tips.withoutTips(), []);
});

test('the pages are short, complete and say who they come from', () => {
  for (const [name, page] of Object.entries(tips.TIPS)) {
    assert.ok(page.from && page.emoji, name);
    assert.ok(page.parts[0][1].length >= 2, `${name} starts with the basics`);
    for (const [part, list] of page.parts) {
      const names = list.map(([n]) => n);
      assert.equal(new Set(names).size, names.length, `${name}, ${part}: the same one twice`);
      for (const tip of list) {
        assert.ok(tip.length === 2 || tip[2] === tips.KNOW, `${name}: ${tip[0]}`);
        assert.ok(!(tip[2] && part === tips.LEAVE), `${name}: ${tip[0]} is in the part nobody ticks`);
        assert.ok(tip[0].length <= 34, `${name}: "${tip[0]}" is long for a title`);
        assert.ok(tip[1].length >= 12 && tip[1].length <= 190, `${name}: ${tip[0]} has ${tip[1].length} letters`);
        assert.ok(!tip[1].includes('—'), `${name}: ${tip[0]}`);
      }
    }
  }
});

test('old names and your own habits find their page', () => {
  const at = { Skincare: 'Skincare', 'Take creatine': 'Creatine', 'Wash my face': 'Skincare', 'Morning run': 'Cardio', 'Brush my teeth': 'Brush teeth', 'No screens 30 min before bed': 'No phone in bed', 'Drink water': 'Water', 'Book a haircut': 'Haircut', 'Trim my eyebrows': 'Eyes & brows', 'Put on perfume': 'Scent & breath', 'Hold eye contact': 'Presence', 'Wake up at 7': 'Sleep schedule', 'Call my mum': 'Call family', 'Thank someone': 'Kind gesture', 'Write 300 words': 'Write', 'Feed the cat': null };
  for (const [name, page] of Object.entries(at)) assert.equal(tips.tipsPage(name), page, name);
  assert.equal(tips.tipsKey('Feed the cat'), 'feed the cat');
  for (const name of ['Clean up at night', 'Tidy up by nine', 'Get up every hour']) assert.notEqual(tips.tipsPage(name), 'Sleep schedule', name);
  for (const name of ['Write code', 'Write down expenses']) assert.notEqual(tips.tipsPage(name), 'Write', name);
  assert.deepEqual(['Up by 7', 'Get up at 6', 'Write a page'].map(tips.tipsPage), ['Sleep schedule', 'Sleep schedule', 'Write']);
});

test('the list of all of them has each page once', () => {
  const listed = tips.tipsIndex().flatMap((a) => a.pages);
  assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual([...listed].sort(), Object.keys(tips.TIPS).sort());
});

test('what you add yourself is kept with the page, can be changed, deleted and brought back', () => {
  const store = app.storeWith({ habits: [] });
  store.do.saveTip('Skincare', { name: 'Humidifier', text: 'In winter' });
  store.do.saveTip('Skincare', { name: 'Second', text: '' });
  const [first, second] = tips.tipsOf(store.state, 'Skincare');
  assert.deepEqual([first.name, second.name], ['Humidifier', 'Second']);
  store.do.saveTip('Skincare', { ...first, text: 'At night' });
  assert.equal(tips.tipsOf(store.state, 'Skincare')[0].text, 'At night');
  store.do.deleteTip('Skincare', second.id);
  assert.equal(tips.tipsOf(store.state, 'Skincare').length, 1);
  store.do.saveTip('Skincare', second);
  assert.equal(tips.tipsOf(store.state, 'Skincare')[1].id, second.id);
  store.do.deleteTip('Skincare', first.id);
  store.do.deleteTip('Skincare', second.id);
  assert.deepEqual(store.state.tips, {});
  assert.deepEqual(tips.tipsOf({ tips: { Skincare: null } }, 'Skincare'), []);
});

test('a search finds pages by their name first, then by what a tip in them says, yours too', () => {
  const state = { habits: [{ id: 'a', name: 'Feed the cat' }], tips: { 'feed the cat': [{ id: '1', name: 'Dry food', text: 'À noite, 40 g' }], Gym: [] } };
  assert.deepEqual(tips.ownPages(state), ['Feed the cat']);
  assert.deepEqual(tips.findTips(state, '  '), []);
  assert.equal(tips.findTips(state, 'skin')[0].page, 'Skincare');
  assert.ok(!('tip' in tips.findTips(state, 'skin')[0]));
  assert.deepEqual(tips.findTips(state, 'a noite'), [{ page: 'Feed the cat', tip: 'Dry food' }]);
  assert.ok(tips.findTips(state, 'pillowcase').some((x) => x.page === 'Skincare' && x.tip));
  assert.deepEqual(tips.findTips(state, 'xylophone'), []);
  // Deleted from your habits, what you wrote about it is still there.
  assert.deepEqual(tips.ownPages({ ...state, habits: [] }), ['Feed the cat']);
});

test('what you already do is ticked, counted, and no longer said to you', () => {
  const store = app.storeWith({ habits: [] });
  assert.ok(tips.noneDone(store.state));
  const said = () => tips.spokenTips(store.state, 'Skincare').filter((line) => line.startsWith('Cleanser: ')).length;
  const before = said();
  store.do.tickTip('Skincare', tips.doneId('Morning', 'Cleanser'));
  assert.ok(tips.isDone(store.state, 'Skincare', 'Morning', 'Cleanser'));
  assert.ok(!tips.isDone(store.state, 'Skincare', 'Night', 'Cleanser'), 'the same name at night is another one');
  assert.equal(said(), before - 1);
  store.do.saveTip('Skincare', { name: 'Humidifier', text: 'In winter' });
  const [own] = tips.tipsOf(store.state, 'Skincare');
  store.do.saveTip('Skincare', { ...own, done: true });
  assert.equal(tips.doneCount(store.state, 'Skincare'), 2);
  assert.equal(tips.nextTip(store.state, 'Skincare'), 'Moisturizer');
  assert.equal(tips.nextTip(store.state, 'Gym'), null, 'nothing is asked before you start');
  assert.ok(!tips.spokenTips(store.state, 'Skincare').some((line) => line.startsWith('Humidifier')));
  store.do.saveTip('Skincare', { ...own, done: false });
  store.do.tickTip('Skincare', tips.doneId('Morning', 'Cleanser'));
  assert.deepEqual(store.state.tipsDone, {});
  assert.ok(tips.noneDone(store.state));
  // One that left the page, or was never something to do, isn't counted.
  assert.equal(tips.doneCount({ tips: {}, tipsDone: { Sunscreen: ['Going further/Clouds', 'The basics/Gone'] } }, 'Sunscreen'), 0);
  assert.equal(tips.doneCount({}, 'Feed the cat'), 0);
});

test('one of yours can go under a part of the page, and come back out of it', () => {
  const store = app.storeWith({ habits: [] });
  store.do.saveTip('Skincare', { name: 'Vitamin C', text: 'Before the SPF', part: 'Morning' });
  const [tip] = tips.tipsOf(store.state, 'Skincare');
  assert.equal(tip.part, 'Morning');
  store.do.saveTip('Skincare', { ...tip, part: null });
  assert.ok(!('part' in tips.tipsOf(store.state, 'Skincare')[0]));
});

test('every page has an icon like the others, not a plain emoji', () => {
  const { HABIT_ICONS, iconIn } = app.feature('habitIcons');
  for (const [name, { emoji }] of Object.entries(tips.TIPS)) assert.ok(HABIT_ICONS[iconIn([], { name, emoji })], name);
});
