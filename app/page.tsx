import App from "@/components/App";
import { allFacts } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function Page() {
  return <App merchants={allFacts()} />;
}
