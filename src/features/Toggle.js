import React from 'react';
import { Switch } from 'react-native';
import { ANDROID } from './phone';
import { colors } from './theme';

// The iPhone's switch is right by itself. Android's comes with a green knob, whatever the colour of the app.
const OFF = { track: '#3A3A4C', knob: '#B9B9C9' };

/** An on/off switch in the app's colour. */
export default function Toggle({ value, ...rest }) {
  const look = ANDROID ? { trackColor: { true: colors.accent, false: OFF.track }, thumbColor: value ? '#FFFFFF' : OFF.knob } : { trackColor: { true: colors.accent } };
  return <Switch value={value} {...look} {...rest} />;
}
