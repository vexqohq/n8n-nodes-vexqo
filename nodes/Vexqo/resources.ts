import type { INodeProperties, INodePropertyOptions, IHttpRequestOptions } from 'n8n-workflow';

type Resource =
	| 'googleTrends'
	| 'hackerNews'
	| 'perplexity'
	| 'productHunt'
	| 'reddit'
	| 'tiktokShop'
	| 'account'
	| 'ebay'
	| 'instagram'
	| 'meta'
	| 'research'
	| 'shopify'
	| 'tiktok';
type Operation = {
	name: string;
	value: string;
	action: string;
	description: string;
	method?: IHttpRequestOptions['method'];
	url: string;
	include?: 'posts' | 'reels' | 'comments';
	repeated?: boolean;
	fields?: INodeProperties[];
};

function query(
	displayName: string,
	name: string,
	type: INodeProperties['type'],
	defaultValue: INodeProperties['default'],
	description: string,
	extra: Partial<INodeProperties> = {},
): INodeProperties {
	return {
		displayName,
		name: name.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
		type,
		default: defaultValue,
		description,
		routing: { send: { type: 'query', property: name } },
		...extra,
	};
}
function text(
	displayName: string,
	name: string,
	description: string,
	placeholder: string,
): INodeProperties {
	return {
		displayName,
		name,
		type: 'string',
		default: '',
		required: true,
		description,
		placeholder,
	};
}
function choices(
	displayName: string,
	name: string,
	values: Array<[string, string]>,
	defaultValue: string,
	description: string,
): INodeProperties {
	return query(displayName, name, 'options', defaultValue, description, {
		options: values.map(([label, value]) => ({ name: label, value })),
	});
}
function options(fields: INodeProperties[]): INodeProperties {
	return {
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		options: fields.sort((a, b) => a.displayName.localeCompare(b.displayName)),
	};
}
const limit = (value: number, max: number) =>
	query('Limit', 'limit', 'number', value, 'Max number of results to return', {
		typeOptions: { minValue: 1, maxValue: max, numberPrecision: 0 },
	});
const view = () =>
	choices(
		'Response Format',
		'view',
		[
			['Compact', 'compact'],
			['Raw', 'raw'],
		],
		'compact',
		'Compact creative groups or original source fields; same collection and credit cost',
	);
const proxyCountry = () =>
	query(
		'Proxy Country',
		'country',
		'string',
		'',
		'Two-letter proxy exit country; does not filter audiences or select an eBay marketplace',
		{ placeholder: 'US' },
	);
const maxAge = () =>
	query(
		'Maximum Cached Age',
		'max_age',
		'number',
		0,
		'Maximum acceptable cache age in seconds; 0 collects fresh and cached results have the same credit cost',
		{ typeOptions: { minValue: 0, maxValue: 300, numberPrecision: 0 } },
	);
const socialOptions = () => options([maxAge(), proxyCountry()]);
const username = () =>
	text('Username', 'username', 'Public profile username without the @ prefix', 'example');
const postTarget = () =>
	query(
		'Post URL or ID',
		'target',
		'string',
		'',
		'Full public HTTPS post URL or post ID; short links are unsupported',
		{ required: true, placeholder: 'https://www.tiktok.com/@example/video/1234567890' },
	);
const productUrl = (): INodeProperties => ({
	...text(
		'Product URL',
		'productUrl',
		'Public Shopify product URL; include ?variant=ID to select a variant',
		'https://store.example/products/item',
	),
	routing: { send: { type: 'body', property: 'url' } },
});

const required = (label: string, key: string, description: string, placeholder: string) =>
	query(label, key, 'string', '', description, { required: true, placeholder });
const integer = (
	label: string,
	key: string,
	value: number,
	minValue: number,
	maxValue: number,
	description: string,
) =>
	query(label, key, 'number', value, description, {
		typeOptions: { minValue, maxValue, numberPrecision: 0 },
	});
const story = () => required('Story ID', 'id', 'Numeric story ID as text', '12345678');
const page = () => integer('Page', 'page', 1, 1, 50, 'Source page number');
const huntTarget = () =>
	required('Product', 'target', 'Product slug or full HTTPS product URL', 'clipjack');
const searchTerm = () =>
	required('Search Query', 'q', 'Words to search for', 'workflow automation');
const headless = () =>
	query(
		'Headless',
		'headless',
		'boolean',
		true,
		'Whether the service should run its browser without a visible window. Omit to use the service default.',
	);
const shopWarning = (): INodeProperties => ({
	displayName:
		'Experimental US coverage. Check Account rates before running. Standard costs are 250 credits per search or 200 per product, including partial results.',
	name: 'shopNotice',
	type: 'notice',
	default: '',
});
const shopOptions = () =>
	options([
		maxAge(),
		query('Country', 'country', 'string', 'us', 'Only the US market is supported'),
	]);
const instagramTarget = () => ({
	...postTarget(),
	placeholder: 'https://www.instagram.com/reel/EXAMPLE/',
	description: 'Full public HTTPS post or Reel URL, or shortcode',
});
const listingFields = () => [
	username(),
	limit(12, 48),
	options([
		maxAge(),
		proxyCountry(),
		query(
			'Cursor',
			'cursor',
			'string',
			'',
			'Use collection.next_cursor with the same username, listing type and limit',
		),
	]),
];

export const resourceOperations: Record<Resource, Operation[]> = {
	googleTrends: [
		{
			name: 'Search',
			value: 'search',
			action: 'Search Google Trends',
			description: 'Compare relative search interest for up to five terms or topic IDs',
			url: '/google-trends/search',
			fields: [
				required('Search Terms', 'q', 'Comma-separated search terms or topic IDs', 'n8n,Make'),
				options([
					query('Geography', 'geo', 'string', '', 'Geographic code, omitted for worldwide', {
						placeholder: 'US',
					}),
					query(
						'Date Range',
						'date',
						'string',
						'today 12-m',
						'Trends preset or pair of dates separated by a space',
						{ placeholder: 'today 3-m' },
					),
					integer(
						'Category ID',
						'category',
						0,
						0,
						99999,
						'Google category number, or 0 for all categories',
					),
					choices(
						'Search Property',
						'property',
						[
							['Google Images', 'images'],
							['Google News', 'news'],
							['Google Shopping', 'froogle'],
							['Web Search', 'web'],
							['YouTube', 'youtube'],
						],
						'web',
						'Google search surface',
					),
					query('Language', 'hl', 'string', 'en-US', 'Display language code'),
					integer('Timezone Offset', 'tz', 0, -840, 840, 'UTC minus local time, in minutes'),
					query(
						'Include',
						'include',
						'string',
						'interest_over_time,interest_by_region,related_queries,related_topics',
						'Comma-separated sections to return: interest_over_time, interest_by_region, related_queries, related_topics',
					),
				]),
			],
		},
	],
	hackerNews: [
		{
			name: 'Get Comments',
			value: 'getComments',
			action: 'Get Hacker News comments',
			description: 'Read visible comments for a story',
			url: '/hackernews/story/comments',
			fields: [story(), limit(10, 100)],
		},
		{
			name: 'Get Profile',
			value: 'getProfile',
			action: 'Get a Hacker News profile',
			description: 'Read a public user profile',
			url: '/hackernews/profile',
			fields: [required('Username', 'username', 'Hacker News username', 'pg')],
		},
		{
			name: 'Get Stories',
			value: 'getStories',
			action: 'Get Hacker News stories',
			description: 'Read a page of stories from a feed',
			url: '/hackernews/stories',
			fields: [
				choices(
					'Feed',
					'feed',
					[
						['Ask HN', 'ask'],
						['Best', 'best'],
						['Jobs', 'jobs'],
						['New', 'new'],
						['Show HN', 'show'],
						['Top', 'top'],
					],
					'top',
					'Feed to read',
				),
				page(),
				limit(10, 100),
			],
		},
		{
			name: 'Get Story',
			value: 'getStory',
			action: 'Get a Hacker News story',
			description: 'Read a story by numeric ID',
			url: '/hackernews/story',
			fields: [story()],
		},
		{
			name: 'Search',
			value: 'search',
			action: 'Search Hacker News stories',
			description: 'Find public stories by keyword',
			url: '/hackernews/search',
			fields: [searchTerm(), page(), limit(10, 100)],
		},
	],
	perplexity: [
		{
			name: 'Search',
			value: 'search',
			action: 'Search Perplexity',
			description: 'Ask a question and return the answer, sources and observed mode',
			url: '/perplexity/search',
			fields: [
				required(
					'Question',
					'q',
					'Question to ask, up to 4000 characters',
					'Which tools help teams automate research?',
				),
				choices(
					'Mode',
					'mode',
					[
						['Basic', 'basic'],
						['Pro', 'pro'],
					],
					'basic',
					'Requested mode. Inspect observed_mode and mode_downgraded in the result.',
				),
				options([
					query('Country', 'country', 'string', '', 'Two-letter collection session country', {
						placeholder: 'gb',
					}),
					query('Language', 'language', 'string', 'en-US', 'Language code'),
					query('Timezone', 'timezone', 'string', 'UTC', 'IANA timezone name', {
						placeholder: 'Asia/Nicosia',
					}),
				]),
			],
		},
	],
	productHunt: [
		{
			name: 'Get Comments',
			value: 'getComments',
			action: 'Get Product Hunt comments',
			description: 'Read visible comments for a product',
			url: '/producthunt/product/comments',
			fields: [huntTarget(), limit(10, 100)],
		},
		{
			name: 'Get Launches',
			value: 'getLaunches',
			action: 'Get Product Hunt launches',
			description: 'Read today’s featured organic launches',
			url: '/producthunt/launches',
			fields: [limit(10, 100)],
		},
		{
			name: 'Get Leaderboard',
			value: 'getLeaderboard',
			action: 'Get a Product Hunt leaderboard',
			description: 'Read ranked launches for a chosen date and period',
			url: '/producthunt/leaderboard',
			fields: [
				choices(
					'Period',
					'period',
					[
						['Daily', 'daily'],
						['Monthly', 'monthly'],
						['Weekly', 'weekly'],
					],
					'daily',
					'Ranking period',
				),
				limit(10, 100),
				options([
					query(
						'Date',
						'date',
						'string',
						'',
						'Date in the period, YYYY-MM-DD. Defaults to today in Pacific time.',
						{ placeholder: '2026-12-01' },
					),
				]),
			],
		},
		{
			name: 'Get Product',
			value: 'getProduct',
			action: 'Get a Product Hunt product',
			description: 'Read a product by slug or URL',
			url: '/producthunt/product',
			fields: [huntTarget()],
		},
		{
			name: 'Get Topic',
			value: 'getTopic',
			action: 'Get products for a Product Hunt topic',
			description: 'List products on a public topic page',
			url: '/producthunt/topic',
			fields: [
				required('Topic', 'topic', 'Topic slug or full HTTPS topic URL', 'developer-tools'),
				limit(10, 100),
			],
		},
	],
	reddit: [
		{
			name: 'Get Post',
			value: 'getPost',
			action: 'Get a Reddit post',
			description: 'Read a public post and its visible comments',
			url: '/reddit/posts',
			fields: [
				required('Post URL or ID', 'target', 'Public Reddit post ID or full HTTPS URL', '1k0ni6s'),
				choices(
					'Sort',
					'sort',
					[
						['Best', 'best'],
						['Controversial', 'controversial'],
						['New', 'new'],
						['Old', 'old'],
						['Top', 'top'],
					],
					'best',
					'Comment order',
				),
				integer(
					'Comment Limit',
					'comment_limit',
					20,
					0,
					50,
					'Maximum number of visible comments, or 0 for the post alone',
				),
			],
		},
		{
			name: 'Get Subreddit Posts',
			value: 'getSubredditPosts',
			action: 'Get subreddit posts',
			description: 'Read a public feed and available rules',
			url: '=/reddit/r/{{ toPathSegment($parameter.subreddit) }}/posts',
			fields: [
				text('Subreddit', 'subreddit', 'Subreddit name without r/', 'SaaS'),
				choices(
					'Sort',
					'sort',
					[
						['Hot', 'hot'],
						['New', 'new'],
						['Top', 'top'],
					],
					'hot',
					'Feed order',
				),
				limit(25, 100),
			],
		},
		{
			name: 'Search',
			value: 'search',
			action: 'Search Reddit posts',
			description: 'Search public posts across Reddit or in a subreddit',
			url: '/reddit/search',
			fields: [
				searchTerm(),
				choices(
					'Sort',
					'sort',
					[
						['Comments', 'comments'],
						['Hot', 'hot'],
						['New', 'new'],
						['Relevance', 'relevance'],
						['Top', 'top'],
					],
					'relevance',
					'Search result order',
				),
				limit(25, 100),
				options([
					query(
						'Subreddit',
						'subreddit',
						'string',
						'',
						'Restrict search to one subreddit without r/',
						{ placeholder: 'SaaS' },
					),
				]),
			],
		},
	],
	tiktokShop: [
		{
			name: 'Get Product',
			value: 'getProduct',
			action: 'Get a TikTok Shop product',
			description: 'Read a public US product page',
			url: '/tiktok/shop/products',
			fields: [
				shopWarning(),
				required(
					'Product URL',
					'target',
					'Full HTTPS TikTok Shop US product URL',
					'https://shop.tiktok.com/us/pdp/example/1732392553475772776',
				),
				shopOptions(),
			],
		},
		{
			name: 'Search',
			value: 'search',
			action: 'Search TikTok Shop products',
			description: 'Find products in a US search preview',
			url: '/tiktok/shop/search',
			fields: [shopWarning(), searchTerm(), limit(15, 15), shopOptions()],
		},
	],
	account: [
		{
			name: 'Check Health',
			value: 'health',
			action: 'Check Vexqo service health',
			description: 'Read the API health status',
			url: '/health',
		},
		{
			name: 'Get',
			value: 'get',
			action: 'Get account details',
			description: 'Read credits, rate limits and account-specific prices',
			url: '/account',
		},
	],
	ebay: [
		{
			name: 'Get Listing',
			value: 'getListing',
			action: 'Get an eBay listing',
			description: 'Read a listing by its numeric item ID',
			url: '=/ebay/listings/{{ toPathSegment($parameter.listingId) }}',
			fields: [
				text('Listing ID', 'listingId', 'Numeric eBay item ID; keep it as text', '123456789012'),
				options([
					headless(),
					choices(
						'Collection Mode',
						'mode',
						[
							['Automatic', 'auto'],
							['Browser', 'browser'],
							['HTTP', 'http'],
						],
						'auto',
						'Automatic mode costs 4 credits; explicit browser mode can cost more',
					),
					proxyCountry(),
					query(
						'Include HTML',
						'include_html',
						'boolean',
						false,
						'Whether to include source HTML in the response',
					),
				]),
			],
		},
		{
			name: 'Search',
			value: 'search',
			action: 'Search eBay listings',
			description: 'Search one page of active listings',
			url: '/ebay/search',
			fields: [
				query('Search Query', 'q', 'string', '', 'Words to search for in active eBay listings', {
					required: true,
					placeholder: 'vintage camera',
				}),
				query('Page', 'page', 'number', 1, 'Page number to request', {
					typeOptions: { minValue: 1, maxValue: 100, numberPrecision: 0 },
				}),
				query(
					'Results per Page',
					'per_page',
					'options',
					60,
					'Number of results requested per page',
					{
						options: [
							{ name: '60', value: 60 },
							{ name: '120', value: 120 },
							{ name: '240', value: 240 },
						],
					},
				),
				options([
					choices(
						'Sort',
						'sort',
						[
							['Best Match', 'best_match'],
							['Ending Soonest', 'ending_soonest'],
							['Newly Listed', 'newly_listed'],
							['Price: Highest', 'price_highest'],
							['Price: Lowest', 'price_lowest'],
						],
						'best_match',
						'Order of search results',
					),
					choices(
						'Buying Format',
						'buying_format',
						[
							['All', 'all'],
							['Auction', 'auction'],
							['Buy It Now', 'buy_it_now'],
						],
						'all',
						'Buying format to include',
					),
					choices(
						'Condition',
						'condition',
						[
							['Any', 'any'],
							['New', 'new'],
							['Used', 'used'],
						],
						'any',
						'Item condition to include',
					),
					query(
						'Minimum Price (USD)',
						'min_price',
						'number',
						0,
						'Minimum price filter in USD; excludes shipping',
						{ typeOptions: { minValue: 0 } },
					),
					query(
						'Maximum Price (USD)',
						'max_price',
						'number',
						100,
						'Maximum price filter in USD; excludes shipping',
						{ typeOptions: { minValue: 0 } },
					),
					query('Category ID', 'category_id', 'string', '', 'Numeric eBay category ID', {
						placeholder: '625',
					}),
					proxyCountry(),
				]),
			],
		},
	],
	instagram: [
		{
			name: 'Get Comments',
			value: 'getComments',
			action: 'Get Instagram comments',
			description: 'Read a post or Reel with visible comments, charged in blocks of 25',
			url: '/instagram/posts',
			include: 'comments',
			fields: [
				instagramTarget(),
				integer(
					'Comment Limit',
					'comments_limit',
					25,
					1,
					100,
					'Maximum number of unique visible comments',
				),
				socialOptions(),
			],
		},
		{
			name: 'Get Post',
			value: 'getPost',
			action: 'Get an Instagram post',
			description: 'Read a public Instagram post or reel',
			url: '/instagram/posts',
			fields: [instagramTarget(), socialOptions()],
		},
		{
			name: 'Get Profile',
			value: 'getProfile',
			action: 'Get an Instagram profile',
			description: 'Read a public Instagram profile',
			url: '=/instagram/profiles/{{ toPathSegment($parameter.username) }}',
			fields: [username(), socialOptions()],
		},
		{
			name: 'Get Profile Posts',
			value: 'getProfilePosts',
			action: 'Get Instagram profile posts',
			description: 'Read a page of public posts, charged in blocks of 12',
			url: '=/instagram/profiles/{{ toPathSegment($parameter.username) }}',
			include: 'posts',
			fields: listingFields(),
		},
		{
			name: 'Get Profile Reels',
			value: 'getProfileReels',
			action: 'Get Instagram profile reels',
			description: 'Read a page of public reels, charged in blocks of 12',
			url: '=/instagram/profiles/{{ toPathSegment($parameter.username) }}',
			include: 'reels',
			fields: listingFields(),
		},
	],
	meta: [
		{
			name: 'Get Page Ads',
			value: 'getPageAds',
			action: 'Get ads for a Meta page',
			description: 'Read ads captured for a Facebook Page, optionally selecting archive IDs',
			url: '=/facebook/pages/{{ toPathSegment($parameter.pageId) }}/ads',
			repeated: true,
			fields: [
				text('Page ID', 'pageId', 'Numeric Facebook Page ID as text', '123456789012'),
				options([
					headless(),
					integer('Wait Seconds', 'wait_seconds', 40, 5, 60, 'Maximum collection wait in seconds'),
					query('Ad IDs', 'ad_id', 'string', '', 'Comma-separated archive IDs to include', {
						placeholder: '123456789,987654321',
						routing: {
							send: {
								type: 'query',
								property: 'ad_id',
								value: '={{ $value.split(",").map(id => id.trim()).filter(Boolean) }}',
							},
						},
					}),
				]),
			],
		},
		{
			name: 'Get Ad',
			value: 'getAd',
			action: 'Get a Meta ad',
			description: 'Read one ad with its available detail panel',
			url: '=/facebook/ads/{{ toPathSegment($parameter.adId) }}',
			fields: [
				text('Ad ID', 'adId', 'Numeric Meta Ad Library archive ID', '123456789012345'),
				view(),
				options([
					headless(),
					query(
						'Include Creative Assets',
						'include_creative_assets',
						'boolean',
						false,
						'Whether to add the creative asset index; no extra credits',
					),
				]),
			],
		},
		{
			name: 'Search',
			value: 'search',
			action: 'Search Meta ads',
			description: 'Search a page of ads by keyword or advertiser',
			url: '/facebook/ads',
			fields: [
				{
					displayName: 'Search By',
					name: 'searchBy',
					type: 'options',
					noDataExpression: true,
					options: [
						{ name: 'Keyword', value: 'keyword' },
						{ name: 'Advertiser Page ID', value: 'advertiser' },
					],
					default: 'keyword',
				},
				query('Keyword', 'q', 'string', '', 'Keyword or phrase to search for', {
					required: true,
					placeholder: 'running shoes',
					displayOptions: { show: { searchBy: ['keyword'] } },
				}),
				query('Advertiser Page ID', 'page_id', 'string', '', 'Numeric advertiser page ID', {
					required: true,
					placeholder: '123456789012345',
					displayOptions: { show: { searchBy: ['advertiser'] } },
				}),
				query(
					'Country',
					'country',
					'string',
					'ALL',
					'Ad Library country filter: two-letter country code or ALL',
					{ placeholder: 'DE' },
				),
				limit(30, 100),
				view(),
				options([
					choices(
						'Active Status',
						'active_status',
						[
							['Active', 'active'],
							['All', 'all'],
							['Inactive', 'inactive'],
						],
						'active',
						'Status filter; omit to use the API date-aware default',
					),
					choices(
						'Search Type',
						'search_type',
						[
							['Exact Phrase', 'keyword_exact_phrase'],
							['Unordered Keywords', 'keyword_unordered'],
						],
						'keyword_unordered',
						'How the keyword query is matched',
					),
					choices(
						'Ad Type',
						'ad_type',
						[
							['All', 'all'],
							['Credit', 'credit_ads'],
							['Employment', 'employment_ads'],
							['Housing', 'housing_ads'],
							['Political and Issue', 'political_and_issue_ads'],
						],
						'all',
						'Ad category filter',
					),
					choices(
						'Media Type',
						'media_type',
						[
							['All', 'all'],
							['Image', 'image'],
							['Image and Meme', 'image_and_meme'],
							['Meme', 'meme'],
							['None', 'none'],
							['Video', 'video'],
						],
						'all',
						'Creative media filter',
					),
					query(
						'Start Date',
						'start_date',
						'string',
						'',
						'First day ads ran in the period, YYYY-MM-DD; not ad creation date',
						{ placeholder: '2026-11-01' },
					),
					query(
						'End Date',
						'end_date',
						'string',
						'',
						'Last day of the period, YYYY-MM-DD, inclusive',
						{ placeholder: '2026-11-26' },
					),
					query(
						'Include Ad Details',
						'include_ad_details',
						'boolean',
						false,
						'Whether to fetch available detail panels, including published EU reach; normally 2 extra credits per panel',
					),
					query(
						'Include Creative Assets',
						'include_creative_assets',
						'boolean',
						false,
						'Whether to include the creative asset index; no extra credits',
					),
					query(
						'Include Page Information',
						'include_page_info',
						'boolean',
						false,
						'Whether to include advertiser page details; no extra credits',
					),
					query(
						'Include Products',
						'include_products',
						'boolean',
						false,
						'Whether to extract destination products; normally 1 extra credit per link that answers',
					),
					query('Platforms', 'platforms', 'string', '', 'Comma-separated publisher platforms', {
						placeholder: 'facebook,instagram',
					}),
					query('Languages', 'languages', 'string', '', 'Comma-separated language codes', {
						placeholder: 'en,de',
					}),
					choices(
						'Sort By',
						'sort_by',
						[
							['Relevancy', 'relevancy_monthly_grouped'],
							['Total Impressions', 'total_impressions'],
						],
						'total_impressions',
						'Meta search ordering',
					),
					query(
						'Cursor',
						'cursor',
						'string',
						'',
						'Opaque cursor from the previous response; reuse the same search filters',
					),
				]),
			],
		},
	],
	research: [
		{
			name: 'Research Product',
			value: 'research',
			action: 'Research a product',
			description: 'Connect a Shopify product to Meta ads and other sellers',
			method: 'POST',
			url: '/research',
			fields: [
				productUrl(),
				{
					displayName:
						'Normally 100 credits per completed request, including empty or partial results. Read account-specific rates before running batches.',
					name: 'researchCost',
					type: 'notice',
					default: '',
				},
				{
					...query(
						'Country',
						'country',
						'string',
						'ALL',
						'Meta Ad Library country filter: two-letter code or ALL',
					),
					routing: { send: { type: 'body', property: 'country' } },
				},
				{ ...limit(10, 30), routing: { send: { type: 'body', property: 'limit' } } },
			],
		},
	],
	shopify: [
		{
			name: 'Get Product',
			value: 'getProduct',
			action: 'Get a Shopify product',
			description: 'Extract public product prices, variants and availability',
			method: 'POST',
			url: '/shopify',
			fields: [productUrl()],
		},
	],
	tiktok: [
		{
			name: 'Get Post',
			value: 'getPost',
			action: 'Get a TikTok post',
			description: 'Read a public TikTok video or photo post',
			url: '/tiktok/posts',
			fields: [postTarget(), socialOptions()],
		},
		{
			name: 'Get Profile',
			value: 'getProfile',
			action: 'Get a TikTok profile',
			description: 'Read a public TikTok profile',
			url: '=/tiktok/profiles/{{ toPathSegment($parameter.username) }}',
			fields: [username(), socialOptions()],
		},
	],
};

function operationOption({
	name,
	value,
	action,
	description,
	method,
	url,
	include,
	repeated,
}: Operation): INodePropertyOptions {
	return {
		name,
		value,
		action,
		description,
		routing: {
			request: {
				method: method ?? 'GET',
				url,
				...(include ? { qs: { include } } : {}),
				...(repeated ? { arrayFormat: 'repeat' as const } : {}),
			},
		},
	};
}

function outputChoice(resource: string, operation: string, root: string): INodeProperties {
	return {
		displayName: 'Output',
		name: 'output',
		type: 'options',
		default: 'response',
		description:
			'Full response keeps pagination, warnings and metering; items returns one n8n item per result',
		displayOptions: { show: { resource: [resource], operation: [operation] } },
		options: [
			{ name: 'Full Response', value: 'response' },
			{
				name: 'One Item per Result',
				value: 'items',
				routing: {
					output: {
						postReceive: [
							{
								type: 'filter',
								properties: {
									pass: '={{ Array.isArray($responseItem.' + root.split('.').join('?.') + ') }}',
								},
							},
							{ type: 'rootProperty', properties: { property: root } },
						],
					},
				},
			},
		],
	};
}

const defaultOperations: Record<Resource, string> = {
	account: 'get',
	ebay: 'search',
	googleTrends: 'search',
	hackerNews: 'getStories',
	instagram: 'getPost',
	meta: 'search',
	perplexity: 'search',
	productHunt: 'getLaunches',
	reddit: 'search',
	research: 'research',
	shopify: 'getProduct',
	tiktok: 'getPost',
	tiktokShop: 'search',
};
export const resourceProperties: INodeProperties[] = [
	...(Object.keys(defaultOperations) as Resource[]).map((resource): INodeProperties => {
		const defaultValue = defaultOperations[resource];
		return {
			displayName: 'Operation',
			name: 'operation',
			type: 'options',
			noDataExpression: true,
			displayOptions: { show: { resource: [resource] } },
			default: defaultValue,
			options: resourceOperations[resource].map(operationOption),
		};
	}),
	...Object.entries(resourceOperations).flatMap(([resource, operations]) =>
		operations.flatMap((operation) =>
			(operation.fields ?? []).map((field) => ({
				...field,
				displayOptions: {
					show: {
						resource: [resource],
						operation: [operation.value],
						...field.displayOptions?.show,
					},
				},
			})),
		),
	),
	outputChoice('meta', 'search', 'ads'),
	outputChoice('ebay', 'search', 'results'),
	outputChoice('instagram', 'getProfilePosts', 'posts'),
	outputChoice('instagram', 'getProfileReels', 'posts'),
	outputChoice('instagram', 'getComments', 'comments.comments'),
	outputChoice('reddit', 'search', 'posts'),
	outputChoice('reddit', 'getSubredditPosts', 'posts'),
	outputChoice('tiktokShop', 'search', 'products'),
	...['hackerNews', 'productHunt'].flatMap((resource) =>
		resourceOperations[resource as 'hackerNews' | 'productHunt'].map((op) =>
			outputChoice(resource, op.value, 'items'),
		),
	),
];
