import React from 'react';
import { ScrollView, View } from 'react-native';
import { KeyboardDoneBar, Segments, Title } from '../components';
import { dayKey } from '../dates';
import KeyboardRoom from '../KeyboardRoom';
import MoneySpending from '../MoneySpending';
import MoneyWallet from '../MoneyWallet';
import { useBarScroll } from '../nav';
import { useNow } from '../now';
import { useStore } from '../store';
import { TAB_BAR_SPACE } from '../theme';
import { useWalletLive } from '../walletLive';

export default function MoneyScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, setPref } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const view = state.prefs?.moneyView === 'wallet' ? 'wallet' : 'spending';
  // Here and not in the Wallet half: the widget shows these numbers too, also to who never opens that half.
  const live = useWalletLive();

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        {...barScroll}
        contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Title>Money</Title>
        <Segments
          options={[
            ['spending', '🧾 Spending'],
            ['wallet', '👛 Wallet'],
          ]}
          value={view}
          onChange={(k) => setPref('moneyView', k)}
        />
        {view === 'wallet' ? <MoneyWallet now={now} today={today} live={live} /> : <MoneySpending today={today} />}
        <KeyboardRoom />
      </ScrollView>
      <KeyboardDoneBar />
    </View>
  );
}
