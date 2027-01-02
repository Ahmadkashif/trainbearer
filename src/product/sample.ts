import { parseContacts, parseTimeline, suggest, type Item } from "../engine/index.ts";

// Everything here is made up. Phone numbers are 555-01xx and addresses are at example.com, so nobody can be reached.
export const SAMPLE_TIMELINE = `10:00 AM - 1:00 PM Hair and makeup (hair) @ Bridal suite
11:30 AM Florist and caterer arrive, set-up (florist, caterer) @ Orchard
1:30 PM Photographer arrives (photographer) @ Bridal suite
2:00 PM - 3:00 PM Portraits (photographer) @ Lake
3:00 PM Videographer arrives (videographer) @ Orchard
3:30 PM Guest shuttle (shuttle) @ Front gate
4:00 PM - 4:30 PM Ceremony (photographer, videographer, venue) @ Orchard
4:30 PM - 5:30 PM Cocktail hour (caterer, videographer) @ Terrace
4:30 PM - 5:15 PM Family photos (photographer) @ Lake
5:30 PM - 5:45 PM Guests seated (venue, caterer) @ Barn
5:45 PM - 7:15 PM Dinner (caterer) @ Barn
7:15 PM - 7:45 PM Speeches (MC, photographer) @ Barn
7:50 PM - 8:10 PM Sunset photos (photographer) @ Lake
8:15 PM - 8:25 PM Couple's thank-you (MC, photographer) @ Barn
8:25 PM - 8:35 PM Cake (caterer, photographer) @ Barn
8:35 PM - 8:50 PM Bouquet toss (MC) @ Barn
8:50 PM - 11:00 PM Reception party (MC) @ Barn
11:00 PM Venue closes (MC, venue)
11:00 PM - 11:30 PM Shuttle home (shuttle) @ Front gate
11:00 PM - 12:00 AM Load-out (florist, caterer) @ Barn`;

export const SAMPLE_SUPPLIERS = `Ines Marlow, Photographer, 555-0101, ines@example.com
Plumbline Films, Videographer, 555-0102, films@example.com
Pepperwick Catering, Caterer, 555-0103, kitchen@example.com
Dex Rowan, MC, 555-0104, dex@example.com
Stem Department, Florist, 555-0105, stem@example.com
Brushwillow, Hair and makeup, 555-0106, brushwillow@example.com
Tarrydale Shuttles, Shuttle, 555-0107, tarrydale@example.com
Quillmere Barn, Venue, 555-0108, events@example.com`;

export const SAMPLE_NAME = "Rosa and Jamie";
export const SAMPLE_FACTS = "Quillmere Barn, 12 Sample Lane. Vendors park behind the barn. Load in through the green doors. The barn closes at 11:00 PM. Load-out until midnight.";
/** Where the sample's clock stands: the ceremony should have begun. */
export const SAMPLE_CLOCK = 4 * 60 + 720 + 5;

export function samplePlan(): { items: Item[]; suppliers: { id: string; name: string; role: string; phone: string; email: string; bookedUntil: number | null }[] } {
  const until: Record<string, number> = { Photographer: 1260, Videographer: 1065 };
  const suppliers = parseContacts(SAMPLE_SUPPLIERS).contacts.map((c, i) => ({ id: `s${i}`, ...c, bookedUntil: until[c.role] ?? null }));
  const { items } = suggest(parseTimeline(SAMPLE_TIMELINE).drafts, suppliers.map((s) => ({ id: s.id, name: s.name, role: s.role })));
  return { items, suppliers };
}
