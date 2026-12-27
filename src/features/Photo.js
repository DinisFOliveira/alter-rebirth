import React from 'react';
import { Image } from 'expo-image';

/** One of your photos, filling its frame. Kept only in memory: by itself the phone would store a copy that stays after you delete it. */
export default function Photo(props) {
  return <Image contentFit="cover" cachePolicy="memory" {...props} />;
}
