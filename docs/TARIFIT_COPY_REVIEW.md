# rifKANDO Tarifit copy review

The fourth language is an opt-in preview (`rif`, Latin script). The app uses the existing English text where Tarifit copy is missing. Translations are stored in `src/i18n/tarifit.js`; it does not call Glosbe or send any customer data to a translation service.

## Starter wording

- **Azul!** is the preview greeting. Confirm it feels right for your audience, or give us the local wording you prefer. Research: [Glosbe’s hello entry](https://glosbe.com/en/rif/hello) and [Arifino’s Riffian lexicon](https://www.arifino.com/en/riffian-language-tarifit/).
- **Suq n Wammar** is the current Tarifact name for Food Market from the founder's wording for `T0030`. It replaces the earlier preview label “Macca” without changing URLs, database categories, or other languages.
- Workbook batches `T0001–T0200` and `T0220–T0249` are supplied by the founder and applied to the central catalog. `T0201–T0219` still fall back to English. Preserve all variables inside `{{…}}`, including transfer instructions and offer counts.
- Use **Afit** for the FINDit feature in Tarifact platform copy, even in English fallback messages. Do not rename URLs, internal identifiers, or wording provided by marketplace users.
- **Buy:** [Glosbe lists multiple forms](https://glosbe.com/en/rif/buy). None is shipped as a button label; we need the way you would actually ask someone to start shopping.

## Please translate these first

Write what you would naturally say to a buyer or seller from the Rif. You can reply with the numbers and your wording. Keep `rifKANDO`, `Google`, `FINDiT`, `MAD`, and any variables inside `{{…}}` intact unless we explicitly decide on a localized label. If two phrases sound the same in Tarifit, that's fine.

| # | Phrase or meaning | Where people see it | Tarifit |
| --- | --- | --- | --- |
| 1 | Products | Main navigation | |
| 2 | Courses | Main navigation | |
| 3 | Services | Main navigation | |
| 4 | Search products | Catalog search field | |
| 5 | Start shopping | Home page button | |
| 6 | Become a seller | Home page button | |
| 7 | Sign in | Account page | |
| 8 | Continue with Google | Sign-in action | |
| 9 | Create an account | Registration link | |
| 10 | Price | Product page | |
| 11 | Available quantity | Product page | |
| 12 | Out of stock | Product unavailable to order | |
| 13 | Add to cart | Product page button | |
| 14 | View shopping cart | Where buyers review their selected items | |
| 15 | Find something specific | FINDiT guide | |
| 16 | Describe what you’re looking for | FINDiT request form | |
| 17 | Publish request | Makes the FINDiT request public | |
| 18 | Make an offer | Seller replies to a FINDiT request | |
| 19 | Your delivery fee is not set yet | Checkout and order details | |
| 20 | Pay when you receive the parcel | COD instructions, no advance payment | |
| 21 | Place order | Confirms and submits the order | |
| 22 | Confirm order | Seller accepts the order for preparation | |
| 23 | Request pickup | Seller asks Delivery Operations to collect the parcel | |
| 24 | Cancel order | Ends the order; not the same as closing a form | |
| 25 | Help Center | Footer and support | |
| 26 | Contact Support | Footer and support | |

Before publishing checkout, cancellation, refund, or legal wording, have another fluent speaker verify the meaning in context. Add only reviewed entries to the Tarifit catalog. Preserve existing routes, API values, and user-written content.
