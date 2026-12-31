# Market

All pages were seen on 2026-12-31. "Search result" means that we read a search summary and did not open the page.

## Who buys, and how many
Independent wedding planners and day-of coordinators, first in the United States.

- IBISWorld lists 58,141 US wedding planner businesses in 2026 (search result, [page](https://www.ibisworld.com/industry-statistics/number-of-businesses/wedding-planners-united-states/)). Older editions, also search results, gave 21,714 for 2025 and 16,725 for 2024. They disagree too much to be one series, so we plan with 20,000.
- The Knot's 2026 study is reported to say that couples hire 13 suppliers on average (search result, not opened).
- How often weddings run late: **not confirmed**. We found stories and one rival's own figures, but no survey that shows its method.

## What they use and pay now
| Product | When the day runs late | Price |
|---|---|---|
| [AisleTimeline](https://aisletimeline.com/) | Moves later blocks using buffers, keeps anchored items, sends each affected supplier a text and email. Links need no account. Tracks who confirmed. Holds a rain plan. | $35, $89 and $179 a month (search result). Its site asks people to book a demo. |
| [EventSync](https://geteventsync.app/) | Suggests how to win time back, for example 7 minutes from portraits and 5 from the room change. The planner approves, and the team is told in the app. | $49.99 a wedding, Pro $249.99 to $399.99 a year (search result) |
| [WedTrack](https://wedtrack.app/day-of-coordinator-app) | Moves the rest of the day by 5 to 60 minutes, keeps pinned items. Alerts reach suppliers who have the app. | $12.99 a month or $99.99 a year |
| [Timeline Genius](https://www.timelinegenius.com/pricing) | Moves many times at once. Scheduled text reminders. | $54.95 a month, $549.95 a year |
| [Festivity](https://www.festivity.app/) | Private supplier links, confirm or flag. The planner sends updates. | Free during its preview |
| [Cronote](https://www.cronote.com/wedding-timeline.html) | Scheduled texts. A change means deleting and adding cues again. | $5 for 100 credits, $40 for 2,000 |
| [Happily On Time](https://happilyontime.com/) | Live schedule, sign-in needed, no texts. | $49 a wedding |
| [Aisle Planner](https://www.aisleplanner.com/pricing) | A full planning suite. | $54.99 to $244.99 a month |

The free way is a spreadsheet and a group chat. That is the real rival.

**Read this plainly.** Moving a timeline around fixed items and telling suppliers is already sold. AisleTimeline describes most of it, and EventSync describes suggestions. We could not use either product, so we compare with what their pages say. AisleTimeline's page also gives results and customer numbers that we could not check.

## Where we can be better
For planners with a hard finish and suppliers who won't install an app, one product that does all of these: shows several choices with the minutes, limits and overtime of each; reaches suppliers by link with an "OK" or "Can't" answer; re-plans with no signal; and can be tried at once with public prices. We found no rival page that describes all four together. That is not proof that none does it.

## What we measured
Five sample timelines published online, 156 delays of 10 to 45 minutes (`npm run study`).

| Way | Days that ran past the venue's closing time | Suppliers to tell, all cases |
|---|---|---|
| Move everything after it | 92 of 156 | 828 |
| Use free time, shorten nothing | 15 of 156 | 517 |
| Trainbearer's first choice | 0 of 156 | 493 |

Most of the gain comes from using free time. A rival that respects buffers gets that part too. Shortening then saves the last 15 days. Trainbearer cut 295 minutes from planned items to do this. The samples are tidy, and our own rules decided what waits for what and what may be shortened. Real days will be harder.

## Price
**All shares and costs here are our estimates.** We assume that 8,000 of 20,000 planners fit and can be reached in time.

| Monthly price | Share who would pay | Customers | Income a month | Left after cost to serve |
|---|---|---|---|---|
| $19 | 12% | 960 | $18,240 | $14,208 |
| **$29** | 10% | 800 | $23,200 | $19,840 |
| $39 | 7% | 560 | $21,840 | $19,488 |
| $59 | 3.5% | 280 | $16,520 | $15,344 |
| $99 | 1% | 80 | $7,920 | $7,584 |

![Estimated demand](demand.svg)

**Cost to serve one customer: about $4.20 a month.** Texts: 25 weddings a year, 13 suppliers, 4 messages of 2 parts each is 2,600 parts. At $0.0083 ([Twilio](https://www.twilio.com/en-us/sms/pricing/us)) plus about $0.0035 for the carrier, that is $31 a year or $2.56 a month. Card fees are about $1.14 and hosting about $0.50.

**Supply.** With about $60 a month of fixed cost (server, texting number, domain), three customers at $29 cover it. Below about $10 a month, one hour of support a year would use up most of what is left.

**Chosen price:** Solo $29 a month, for one planner and an assistant. Studio $59 a month, for up to eight people. The trial lasts 14 days. $29 is below AisleTimeline's $35 and Timeline Genius's $54.95, and above WedTrack's $12.99, because our supplier messages need no app. $39 comes close in our estimate, so test it after the first 50 customers.

## The first 100 customers
Where: local wedding planner associations and their member lists, venue "preferred planner" pages, planner groups on Facebook where the rules allow offers, and day-of coordinator courses. Start with planners who work at venues with a stated closing time. Aim for 20 conversations before spending on advertising.

First message, for the owner to send (nobody has been contacted):

> Hi [name], I saw that you coordinate weddings at [venue], where the evening ends at [time]. I've made a tool for the moment when the ceremony starts 25 minutes late. You tap "+25", it shows what to shorten so you still finish on time, and each supplier gets a link with only their own new times. They don't need an app.
>
> Would you paste one of your old timelines into it and tell me what it gets wrong? It takes about 10 minutes, and there's a sample wedding here if you'd like to look first: [link]

## What the owner must supply
- A domain. trainbearer.com, .app and .co did not answer a name lookup on 2026-12-31. That does not prove that they are free. Do a trademark check as well.
- Hosting with a disk that is backed up.
- An email sending account and address.
- A Stripe account and two prices, to take money.
- A texting account and US number registration, if we are to send the texts. Until then the planner's own phone sends them.
- A lawyer's review of the privacy page, the terms and the rules on consent to be texted.
