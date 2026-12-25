import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { accountStyles as styles } from './AccountFrame';
import { amountText, coinInfo } from './cryptoData';
import { eur } from './money';
import { moneyStyles as ui } from './moneyUi';
import { numBold } from './theme';

/** One coin: how much of it there is and what that is worth in euros (`value`: null when nobody knows). */
export default function CoinRow({ coin, amount, value, name = coinInfo(coin).name, symbol = coinInfo(coin).symbol }) {
  const { color } = coinInfo(coin);
  const worth = value == null ? 'no price yet' : eur(value);
  return (
    <View style={ui.listRow} accessible accessibilityLabel={`${name}, ${amountText(amount)} ${symbol}, ${worth}`}>
      <View style={[own.badge, { backgroundColor: `${color}24` }]}>
        <Text style={[own.symbol, { color }]} maxFontSizeMultiplier={1.1} numberOfLines={1}>
          {symbol}
        </Text>
      </View>
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Text style={ui.listText} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.sub}>
          {amountText(amount)} {symbol}
        </Text>
      </View>
      <Text style={ui.listValue}>{worth}</Text>
    </View>
  );
}

const own = StyleSheet.create({
  badge: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontSize: 11, ...numBold },
});
