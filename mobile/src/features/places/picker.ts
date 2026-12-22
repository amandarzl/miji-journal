import type { Place } from "./logic";

// Hand-off between the Pet stores screen and the appointment form: the stores screen stores the choice,
// the form takes it (once) when it regains focus.
let pending: Place | null = null;

export const setPickedPlace = (place: Place | null): void => {
  pending = place;
};

export const takePickedPlace = (): Place | null => {
  const place = pending;
  pending = null;
  return place;
};
