import { PhoneBotApp } from "@/components/PhoneBotApp";
import { getPublicConfig } from "@/lib/config";

export default function Home() {
  // Public runtime config (USSD code, demo flag, session length) is safe to hand to the client.
  const config = getPublicConfig();
  return <PhoneBotApp config={config} />;
}
