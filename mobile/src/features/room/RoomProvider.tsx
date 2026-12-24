// Room + shop state shared by the Room tab and the Decor shop sheet, so buying in the sheet updates the room behind it at once.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { fetchCoinBalance } from "@/src/features/care/api";
import { usePets } from "@/src/features/pets/PetProvider";

import { buyItem, equipItem, fetchOwned, fetchRoom, fetchShop, unequipItem } from "./api";
import { actionFor, canAfford, equippedBySlot, itemState, successMessage, type ShopItem, type Slot } from "./logic";
import type { Look } from "./look";

export type ActResult = { ok: boolean; message: string };

type RoomData = { shop: ShopItem[]; owned: string[]; room: { slot: string; item_id: string }[]; coins: number };

async function loadRoomData(petId: string): Promise<RoomData> {
  const [shop, owned, room, coins] = await Promise.all([fetchShop(), fetchOwned(petId), fetchRoom(petId), fetchCoinBalance(petId)]);
  return { shop, owned, room, coins };
}

/** What the Customize sheet is trying out. Shown in the room, never saved. */
export type Preview = { item?: ShopItem; look?: Look };

/** The tab showing in the Customize sheet. */
export type SheetTab = Slot | "pet";

type RoomState = {
  pet: ReturnType<typeof usePets>["pet"];
  shop: ShopItem[];
  owned: Set<string>;
  equipped: Partial<Record<Slot, string>>;
  equippedIds: Set<string>;
  coins: number;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
  act: (item: ShopItem) => Promise<ActResult>;
  preview: Preview;
  setPreview: (preview: Preview) => void;
  tab: SheetTab;
  /** Used by the sheet's own tabs and by taps on the room behind it. Leaving a tab drops what was being tried on. */
  showTab: (tab: SheetTab) => void;
};

const RoomContext = createContext<RoomState | null>(null);

export function RoomProvider({ children }: { children: ReactNode }) {
  const { pet } = usePets();
  const petId = pet?.id;
  const [data, setData] = useState<RoomData>({ shop: [], owned: [], room: [], coins: 0 });
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview>({});
  const [tab, setTab] = useState<SheetTab>("cushion");
  const busy = useRef(false);

  const showTab = useCallback(
    (next: SheetTab) => {
      if (next === tab) return;
      setTab(next);
      setPreview({});
    },
    [tab],
  );

  const reload = useCallback(async () => {
    if (!petId) return;
    try {
      setData(await loadRoomData(petId));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the room.");
    } finally {
      setLoadedFor(petId);
    }
  }, [petId]);

  useEffect(() => {
    if (!petId) return;
    let cancelled = false;
    loadRoomData(petId)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setError("");
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the room.");
      })
      .finally(() => {
        if (!cancelled) setLoadedFor(petId);
      });
    return () => {
      cancelled = true;
    };
  }, [petId]);

  const owned = useMemo(() => new Set(data.owned), [data.owned]);
  const equipped = useMemo(() => equippedBySlot(data.room), [data.room]);
  const equippedIds = useMemo(() => new Set(Object.values(equipped)), [equipped]);

  /** Buy / place / remove, depending on the item's current state. Buying also places it, like the prototype. */
  const act = useCallback(
    async (item: ShopItem): Promise<ActResult> => {
      if (!pet) return { ok: false, message: "Add a pet first." };
      if (busy.current) return { ok: false, message: "" };
      busy.current = true;
      try {
        const action = actionFor(itemState(item, owned, equippedIds));
        if (action === "buy" && !canAfford(data.coins, item.price)) {
          return { ok: false, message: "Not enough coins yet. Log care to earn more." };
        }
        let err: string | null;
        if (action === "buy") {
          err = await buyItem(pet.id, item.id);
          if (!err) err = await equipItem(pet.id, item.id);
        } else if (action === "equip") {
          err = await equipItem(pet.id, item.id);
        } else {
          err = await unequipItem(pet.id, item.slot);
        }
        await reload(); // always: the server is the source of truth, even after an error
        return err ? { ok: false, message: err } : { ok: true, message: successMessage(action, item.name, pet.name) };
      } finally {
        busy.current = false;
      }
    },
    [pet, owned, equippedIds, data.coins, reload],
  );

  const value = useMemo<RoomState>(
    () => ({
      pet,
      shop: data.shop,
      owned,
      equipped,
      equippedIds,
      coins: data.coins,
      loading: petId ? loadedFor !== petId : false,
      error,
      reload,
      act,
      preview,
      setPreview,
      tab,
      showTab,
    }),
    [pet, data.shop, data.coins, owned, equipped, equippedIds, petId, loadedFor, error, reload, act, preview, tab, showTab],
  );
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error("useRoom must be used inside RoomProvider");
  return ctx;
}
