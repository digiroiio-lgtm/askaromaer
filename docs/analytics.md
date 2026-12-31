# Analytics (GA4) — event dictionary

Everything is sent from the browser, only after the visitor accepts analytics cookies. Declined = no data at all.
Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` to enable; `NEXT_PUBLIC_GA_DEBUG=true` turns on GA4 DebugView and console logging (`[track] ...`).

## Parameters added to every event (from the URL)
`page_type` (home, directory, city, category, city_category, question, ask, guide, roamer, blog, become, account, other), `city`, `category`, `content_language`.
User properties: `user_type` (visitor / traveler / roamer / admin), `ui_locale`.

## Events
| Event | When | Extra parameters |
|---|---|---|
| `page_view` | every page / route change | `page_path`, `page_location` |
| `cta_click` | click on elements with `data-track` | `cta`, `link_url` |
| `generate_lead` (key event) | question posted, Roamer application started/finished, guide requested | `lead_type`, `value` (placeholder), `currency` |
| `sign_up` (key event), `login` | after register / login (queued by the server action) | `method` |
| `search` | search forms (`data-search`) | `search_term` |
| `view_item` | guide and Roamer profile pages | `item_type`, `item_id`, `value`, `currency` |
| `select_item` | click on a guide or Roamer card | `item_type`, `item_id` |
| `form_start` | first focus in a tracked form | `form` |
| `form_error` | server returned a validation error | `form`, `fields` |
| `answer_posted` | a Roamer/user posted an answer | — |
| `begin_checkout`, `purchase` (key event) | checkout page / after payment | `value`, `currency`, `transaction_id`, `items` |
| `read_depth` | 50% and 90% scroll on content pages | `percent` |
| `faq_open` | FAQ item opened (`data-faq`) | `question_index` |
| `language_switch` | language menu | `from`, `to` |
| `outbound_click` | link to another domain | `link_domain`, `link_url` |
| `not_found` | 404 page | — |

Generic helper: any link with `data-ev="event_name" data-ev-some-param="x"` sends `event_name {some_param: "x"}`.
Server actions can queue an event with `queueEvent(name, params)` (`src/lib/events.ts`).

## One-time GA4 setup (Admin → Data display)
1. Events → mark as key event: `generate_lead`, `purchase`, `sign_up`.
2. Custom definitions → event-scoped dimensions: `page_type`, `city`, `category`, `lead_type`, `cta`, `content_language`, `form`, `item_type`.
3. Custom definitions → user-scoped: `user_type`, `ui_locale`.
4. Link Search Console (Admin → Product links).
5. Check in DebugView with `NEXT_PUBLIC_GA_DEBUG=true` on a preview deploy, then switch it off.
