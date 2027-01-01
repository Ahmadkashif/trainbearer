import { quiet } from "@/client/quiet";

// Without these words a dead link would carry the home page's title.
export const metadata = quiet("Page not found");
export default function Gone() {
  return <main className="supplier"><h1>This link does not work any more</h1><p>The planner may have sent you a newer one. Look for their last message, or ask them.</p></main>;
}
