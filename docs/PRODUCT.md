# Trainbearer (working name: weddingflow)

**Promise.** When something runs late, tell Trainbearer how late. It works out the rest of the day, shows what each choice costs, and tells every supplier their own new times.

## Who buys it
An independent wedding planner or day-of coordinator, alone or with one or two assistants. The brief says 15 to 40 weddings a year. That number has no source, so the trial must test it.

## The job today
The timeline is a spreadsheet or document, sent as a PDF. On the day something runs late. The planner works out the new times in their head, then texts or walks to the photographer, caterer, florist and transport one by one. They try to remember the sunset, the kitchen and the hour when the music must stop.

## The group we serve better
**Planners whose venue has a hard finish, with 8 to 25 suppliers who will not install an app.** Rivals move the later times and send notices (see `MARKET.md`). We aim to be better in four ways:
1. **It knows what gives.** It uses free time first, then shortens the parts that the planner allowed to be shortened. It shows two to four choices, each with what it costs: minutes cut, limits missed, overtime.
2. **Suppliers need nothing.** Their link opens their own times. They answer "OK" or "Can't make it", and an answer of "can't" comes back to the planner.
3. **It works in a field.** Re-planning runs on the phone. With no signal the new plan is kept, and messages wait or go out from the planner's own phone.
4. **Anyone can start now.** Prices are public, there is a trial, and a sample wedding opens without an account.

## The journey
1. The planner opens the sample wedding, makes the ceremony late and sees the day change.
2. They sign up and paste their own timeline and supplier list, or upload a spreadsheet, or type it in.
3. The product reads it and shows the lines it could not read. It suggests what waits for what, what can't move and what can be shortened. The planner corrects this.
4. It checks the plan: circles, broken limits, a supplier in two places, missing contacts.
5. The planner sends the links. Suppliers open them and confirm. The planner sees who has not.
6. On the day, the phone shows now and next. The planner taps "+20", then "Tell 5 suppliers".
7. Suppliers see the new times and answer. The planner can undo and send again.
8. Afterwards the planner has the history of every change to the times, a PDF and a spreadsheet, and can copy the wedding as a starting point for the next.

## Acceptance criteria
1. A pasted timeline of 15 or more lines becomes a correct plan, and every line that was not read is shown.
2. From the day screen, a delay is planned in two taps: the minutes, then "Tell suppliers".
3. An item that can't move is never moved without a warning that says by how much.
4. The day never runs past its finish while something that may be shortened still can be. If it must, the overrun is shown in minutes.
5. Each choice shows minutes cut, limits missed and overtime before the planner picks it. Nothing changes until they pick.
6. Only suppliers whose own times changed are told, and the message shows the old and the new time.
7. A supplier opens their link with no account, sees only their own times and the shared facts, and can answer "OK" or "Can't make it". The planner sees the answer within 10 seconds.
8. With the phone offline, a re-plan still works and is kept. When the signal returns it is saved, and waiting emails go out once each.
9. Without any keys, messages go by email (or to the local outbox) and by the planner's own texting or WhatsApp app, filled in and ready.
10. Undo brings back the times before the last change and offers to tell the same suppliers. The history shows who changed what and when.
11. The plan downloads as a PDF run sheet for everyone or for one supplier, and as a spreadsheet and calendar file.
12. One workspace can never see another's weddings, suppliers or links. A cancelled link stops working at once.
13. Once times were sent or answered, only an owner can delete that supplier or the wedding. New times and a changed answer keep the earlier ones in a list.

## Not in version one
Client contracts, budgets, guest lists and seating. Reading a photo or scanned PDF of a timeline. Texts sent by us before the owner adds a texting account. Guest messages. A native app. Changing a supplier's own calendar.
