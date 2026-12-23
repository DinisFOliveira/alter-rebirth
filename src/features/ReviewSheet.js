import React from 'react';
import { PageSheet } from './components';
import ReviewScreen from './screens/ReviewScreen';
import { SheetTitle } from './sheets';
import { pixelBold } from './theme';

/** From this hour (2 hours before the day ends) opening the app reminds you to review. */
export const REVIEW_FROM_HOUR = 22;

/**
 * The day's review, as a sheet: opened from the reminder after the alter, or the link on Today.
 * `day` reviews another day (yesterday, when it was left unreviewed); without it, today.
 */
export default function ReviewSheet({ visible, day, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <ReviewScreen
        key={day || 'today'}
        day={day}
        onSaved={onClose}
        header={
          <SheetTitle onClose={onClose} style={{ fontSize: 20, ...pixelBold }}>
            Review
          </SheetTitle>
        }
      />
    </PageSheet>
  );
}
