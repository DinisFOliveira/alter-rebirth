import { useLocalSearchParams } from 'expo-router';

import { SheetScreen } from '../../features/sheets';

export default function Sheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SheetScreen id={id} />;
}
