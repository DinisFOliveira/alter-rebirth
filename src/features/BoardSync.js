import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { myScores } from './board';
import { boardServer, groupKey, sendScores } from './boardApi';
import { setBoardLive } from './boardLive';
import { dayKey } from './dates';
import { useNow } from './now';
import { celebrate } from './Party';
import { raceOrders, raceParty, withMine } from './raceOrders';
import { useStore } from './store';
import { useLive } from './useLive';

const FRESH = 15 * 60 * 1000;
const FRESH_ALONE = 60 * 1000; // you sent the code and wait for someone to join
// Only the installed iPhone app has the native part (modules/alter-race): not Expo Go.
const native = requireOptionalNativeModule('AlterRace');

/** Keeps the leaderboard in step wherever you are in the app, and tells the iPhone what to look for once it is closed. Draws nothing. */
export default function BoardSync() {
  const { state } = useStore();
  const today = dayKey(useNow());
  const there = !!state;
  const code = state?.board?.code;
  // Out of the group, or its data erased: the iPhone stops asking.
  useEffect(() => {
    if (there && !code) native?.setOrders(null, null);
  }, [there, code]);
  return state?.board ? <Sync key={`${state.board.code} ${!!state.demo}`} state={state} today={today} /> : null;
}

function Sync({ state, today }) {
  const { syncBoard } = useStore();
  const { board, training } = state;
  const mine = myScores(training, today);
  const text = JSON.stringify(mine);
  // The sample group (see demo.js) has no server behind it: only you change in it.
  const real = board.sample ? null : board;
  const tried = useRef(board.sent); // what went out last, with or without an answer
  const live = useLive(real?.at, board.members.length < 2 ? FRESH_ALONE : FRESH, async () => {
    tried.current = text;
    syncBoard(real.code, await sendScores(real, mine), text);
  });
  const latest = useRef(live.refresh);
  useEffect(() => {
    latest.current = live.refresh;
  });
  const { busy, error, code } = live;
  useEffect(() => {
    setBoardLive({ busy, error, code, refresh: () => latest.current() });
  }, [busy, error, code]);
  useEffect(() => () => setBoardLive(null), []);

  // A finished workout goes out at once: that is when you want to know. One that comes from the watch with the app closed is sent by
  // the iPhone's own look (the orders below carry it), or when you open the app. One at a time: a second one could get there first.
  useEffect(() => {
    if (busy || text === board.sent || text === tried.current || AppState.currentState !== 'active') return;
    tried.current = text;
    if (real) latest.current();
    else syncBoard(board.code, withMine(board, mine).members, text);
  });

  // You passed a friend, or took a muscle.
  const cheered = useRef(board.news);
  useEffect(() => {
    if (board.news === cheered.current) return;
    cheered.current = board.news;
    if (board.news?.good) celebrate(raceParty(board, today));
  });

  const orders = native ? raceOrders(state, mine, today, boardServer) : null;
  const said = orders ? JSON.stringify(orders) : null;
  const group = board.code;
  useEffect(() => {
    if (!native) return undefined;
    let on = true;
    (said ? groupKey(group) : Promise.resolve(null)).then((key) => on && native.setOrders(said, key));
    return () => {
      on = false;
    };
  }, [said, group]);
  return null;
}
