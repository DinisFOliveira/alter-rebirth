import { Platform, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Shares an Svg (its ref) as a picture `name`.png of that size. Where that can't be done, the words in `message` go instead. */
export async function shareDrawing(svg, { name, width, height, message }) {
  try {
    if (Platform.OS === 'web' || !svg?.toDataURL || !(await Sharing.isAvailableAsync())) throw new Error('no picture here');
    const png = await new Promise((done, fail) => {
      setTimeout(() => fail(new Error('took too long')), 4000);
      svg.toDataURL(done, { width, height });
    });
    const file = new File(Paths.cache, `${name}.png`);
    file.create({ overwrite: true });
    await file.write(Uint8Array.from(atob(png.replace(/^data:[^,]*,/, '').replace(/\s/g, '')), (c) => c.charCodeAt(0)));
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
  } catch {
    await Share.share({ message }).catch(() => {});
  }
}
