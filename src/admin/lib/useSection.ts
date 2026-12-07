import { useState } from "react";
import { useAction } from "../components/ui";
import { api } from "./api";
import type { PageProps, PublicShopSettings } from "./types";

type Key = Exclude<keyof PublicShopSettings, "dataRetentionDays">;

/** État local d'une section des paramètres + enregistrement (PUT /settings). */
export function useSection<K extends Key>({ boot, reloadBoot }: PageProps, key: K) {
  const [value, setValue] = useState<PublicShopSettings[K]>(boot.settings[key]);
  const [base, setBase] = useState(boot.settings[key]);
  const { busy, run } = useAction();
  const dirty = JSON.stringify(value) !== JSON.stringify(base);
  const save = async () => {
    const r = await run(() => api<PublicShopSettings>("/settings", { method: "PUT", body: { [key]: value } }), "Paramètres enregistrés");
    if (r) {
      setValue(r[key]);
      setBase(r[key]);
      await reloadBoot();
    }
  };
  const set = (p: Partial<PublicShopSettings[K]>) => setValue({ ...value, ...p });
  return { value, set, setValue, dirty, busy, save, discard: () => setValue(base) };
}
