// Colours shared by the Room screen and the Decor shop sheet, so the "DECOR SHOP" bar and the sheet it opens look like one piece.
export const ROOM_COLORS = { ink: "#3b2f22", cream: "#fbf3dc", border: "#6b5237", grabber: "#8a7a63", green: "#2f6f55", softBorder: "#dccfae", equipped: "#c9d6b8" } as const;

export const PILL = {
  backgroundColor: ROOM_COLORS.cream,
  borderColor: ROOM_COLORS.border,
  borderWidth: 2,
  borderRadius: 14,
  paddingHorizontal: 12,
  paddingVertical: 6,
} as const;
