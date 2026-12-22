/** One line of the summary after a memory exercise. */
export interface ReviewItem {
  id: string;
  name: string;
  /** Remembered, missed, or picked although it was never shown. */
  state: 'right' | 'wrong' | 'extra';
  note?: string;
}

export interface ReviewGroup {
  label?: string;
  items: ReviewItem[];
}
