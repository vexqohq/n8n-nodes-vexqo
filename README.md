# n8n-nodes-vexqo

Use [Vexqo](https://vexqo.dev) in n8n to research creators, communities, search trends, ads and products. Version 0.2.0 covers 33 operations across 13 resources using a single API key.

One Vexqo API key covers every operation. Requests use your Vexqo credits.

## Installation

This node is available for self-hosted n8n. It is not yet verified for n8n Cloud.

Install [`n8n-nodes-vexqo`](https://www.npmjs.com/package/n8n-nodes-vexqo) from **Settings → Community nodes → Install**. See the [n8n installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

1. Get an API key at [vexqo.dev](https://vexqo.dev).
2. Add a **Vexqo API** credential in n8n and paste the key into **API Key**.
3. Test the credential. The test reads `/account` to check access.

The key is sent in the `X-API-Key` header to `https://api.vexqo.dev`. Keep it in n8n credentials, not workflow fields or exported JSON.

## Operations

| Resource | Operations |
| --- | --- |
| Account | Read credits, limits and prices or check service health |
| eBay | Search listings and get one listing by ID |
| Google Trends Search | Compare up to five terms or topic IDs across time, regions and related searches |
| Hacker News Item | Browse feeds, search stories, read a story, comments or a profile |
| Instagram | Get a post, comments, a profile, profile posts or profile Reels |
| Meta Ad | Search by keyword or advertiser, get an ad by ID or list ads captured for a Page |
| Perplexity | Ask a question in Basic or Pro mode with language, timezone and country controls |
| Product Hunt | Read launches, leaderboards, product details, comments and topics |
| Product Research | Find Meta ads and possible sellers for a Shopify product |
| Reddit | Search posts, read a subreddit feed or get a post with visible comments |
| Shopify Product | Extract a product from its public URL, optionally selecting a variant |
| TikTok | Read a public post or profile |
| TikTok Shop | Search US products or get a product by URL (experimental) |

## Usage

### Find standout Reels

Select **Instagram → Get Profile Reels**, enter a username without the @ sign, and request 24 items. Keep **Full Response** to inspect `parts.reels`, the `posts` array and `collection.next_cursor`. Compare each available comment count with the median of the other counts for that creator. Check `metrics_precision.comments` before using a number. Use **Get Post** with the leading shortcode to check its detail count.

**Get Profile Posts** retains its operation ID and now uses the profile route with `include=posts`. Posts and Reels accept 1–48 results per page. Reuse the same username, listing type and limit with **Options → Cursor**. Some previews have no next cursor. **Get Comments** requests up to 100 visible comments. Check `parts.comments` and `comments.partial` for gaps. Listings and comments add charges in blocks of 12 and 25 respectively.

### Save ads to a spreadsheet

Connect a trigger to **Vexqo → Meta Ad → Search**. Enter a keyword, select a country, and choose **One Item per Result** under **Output**. Connect Google Sheets to append the returned ads.

### Check a product

Choose **Shopify Product → Get Product** and enter its full public product URL. Include `?variant=ID` to select a variant. Exact inventory quantities are not always public.

Choose **Product Research → Research Product** to find related ads and linked sellers. Research normally costs **100 credits per completed request**, including empty or partial results. Check your account for its rates. Possible matches are candidates, not confirmed sellers of the same product.

### Responses and pagination

Full responses preserve partial results, pagination, source information and warnings. **One Item per Result** splits list results for Meta and eBay searches, Instagram listings and comments, Reddit searches and feeds, Hacker News, Product Hunt and TikTok Shop searches. Use the full response when distinguishing missing data from an empty list. Meta Page ads arrive as a top-level array.

For Google Trends, set **Include** to a comma-separated selection of `interest_over_time`, `interest_by_region`, `related_queries` and `related_topics`. Perplexity may downgrade a Pro request. Check `observed_mode` and `mode_downgraded`. TikTok Shop is experimental and US-only. Standard charges are 250 credits per search or 200 per product, including successful partial results. Check **Account → Get** before scheduling batches.

Search operations request one page at a time. For eBay and Hacker News pages, set **Page**. For Meta, pass the returned cursor in **Options → Cursor**. This node does not automatically fetch more pages or retry research.

## Limits and costs

- TikTok and Instagram support known-post and profile lookups, not keyword search.
- Instagram profile posts may be a partial preview. Read the collection fields in Full Response.
- eBay search returns active listings, not sold-price history. Schedule repeated lookups and save observations to track changes.
- Meta EU reach and audience fields depend on what Meta publishes. Missing values do not mean zero.
- **Proxy Country** selects a collection exit country. It does not filter social audiences or select an eBay marketplace.
- Optional Meta enrichment and eBay modes can change credit costs. Check **Account → Get** and the [API docs](https://docs.vexqo.dev) for current prices and limits.
- API errors remain failed node executions. Handle rate limits in your workflow; avoid repeatedly retrying paid research.

## Compatibility

Requires n8n **2.46.1 or later**. Tested with n8n **2.49.7** and Node.js 24. Uses n8n's declarative HTTP routing with no external runtime dependencies.

## Development

```sh
npm ci --ignore-scripts
npm run build
npm run lint
N8N_BINARY=/absolute/path/to/n8n npm test
# Optional contract check against a saved https://api.vexqo.dev/openapi.json
node tests/openapi.cjs /path/to/openapi.json
```

The suite loads the compiled node in real n8n with a temporary database. A test-only loader directs requests to a local fixture server. It checks all operations, query/body encoding, credentials, output modes, HTTP failures and path validation. It uses a synthetic key and does not call Vexqo or external destinations.

See [RELEASING.md](RELEASING.md) for publishing setup.

## Links

- [API docs](https://docs.vexqo.dev)
- [Example workflows](https://vexqo.dev/n8n-workflows/)
- [Issues](https://github.com/vexqohq/n8n-nodes-vexqo/issues)
- [Changelog](CHANGELOG.md)

MIT licensed. [n8n](https://n8n.io) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.
