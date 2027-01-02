import { toast } from "@/components/Toast";
import { type Feature, FEATURES, needs, unlocks } from "@/lib/featureTypes";
import { useLevel } from "./Access";
import { openStudioSettings } from "./events";

export function useGate(feature: Feature) {
  const level = useLevel();
  return () => {
    if (unlocks(level, feature)) return true;
    toast(needs(feature));
    openStudioSettings(FEATURES[feature][0]);
    return false;
  };
}
