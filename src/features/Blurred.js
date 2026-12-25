import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, FeGaussianBlur, Filter, Text as SvgText } from 'react-native-svg';
import { colors } from './theme';

/** Where an amount would be: made-up digits out of focus, the same for everybody, so not even its length shows. */
export default function Blurred({ text = '€888.88', size = 15, right = false }) {
  const height = Math.round(size * 1.9);
  const width = Math.round(size * 0.62 * text.length + size);
  return (
    <View aria-hidden pointerEvents="none" style={{ marginVertical: -Math.round(size * 0.3), [right ? 'marginRight' : 'marginLeft']: -Math.round(size * 0.35) }}>
      <Svg width={width} height={height}>
        <Defs>
          <Filter id={`blur${size}`} x="-20%" y="-40%" width="140%" height="180%">
            <FeGaussianBlur stdDeviation={size * 0.2} />
          </Filter>
        </Defs>
        <SvgText filter={`url(#blur${size})`} x={right ? width - size * 0.4 : size * 0.4} y={height * 0.5 + size * 0.36} textAnchor={right ? 'end' : 'start'} fontSize={size} fontWeight="700" fill={colors.text}>
          {text}
        </SvgText>
      </Svg>
    </View>
  );
}
