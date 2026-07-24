import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CollectionScreen } from './collection.screen';
import { GarmentDetailScreen } from './detail/garment-detail.screen';
import { GarmentEditScreen } from './detail/garment-edit.screen';
import type { WardrobeItem } from './api/types';

/**
 * Wardrobe navigation: the collection grid, a garment detail view, and its edit
 * form. Detail/edit receive the item as a route param (already in the list
 * cache, so no refetch); edits invalidate the list on save.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- must be a `type` for React Navigation's ParamListBase index-signature constraint.
export type WardrobeStackParamList = {
  Collection: undefined;
  GarmentDetail: { item: WardrobeItem };
  GarmentEdit: { item: WardrobeItem };
};

const Stack = createNativeStackNavigator<WardrobeStackParamList>();

export function WardrobeStack(): JSX.Element {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#0B0B0D' } }}
    >
      <Stack.Screen name="Collection" component={CollectionScreen} />
      <Stack.Screen name="GarmentDetail" component={GarmentDetailScreen} />
      <Stack.Screen name="GarmentEdit" component={GarmentEditScreen} />
    </Stack.Navigator>
  );
}
